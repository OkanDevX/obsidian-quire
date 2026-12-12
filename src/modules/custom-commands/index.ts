import {
	type App,
	FuzzySuggestModal,
	type FuzzyMatch,
	getIconIds,
	MarkdownView,
	type SettingDefinitionItem,
	setIcon,
} from "obsidian";
import type { PinnedCommand } from "../../core/data";
import { CommandPicker, findCommand, runCommand } from "../../core/commands";
import { type Conflict, QuireModule } from "../../core/module";
import type { InsertItem } from "../slash-menu/items";

type Place = "toolbar" | "slash" | "editorMenu" | "viewHeader";

const PLACES: { id: Place; name: string; desc: string }[] = [
	{ id: "toolbar", name: "Selection toolbar", desc: "Buttons at the end of the toolbar above selected text (when the Selection toolbar module is on)." },
	{ id: "slash", name: "Slash menu", desc: "Items under \"Your commands\" in the / menu and the + menu." },
	{ id: "editorMenu", name: "Right-click menu", desc: "Items in the editor's right-click menu." },
	{ id: "viewHeader", name: "Note header", desc: "Buttons in the top right of every note, next to Obsidian's own." },
];

const HEADER_CLASS = "quire-pinned-action";

/** Commands pinned where you want them: the selection toolbar, the slash menu, the right-click menu, the note header. */
export class CustomCommandsModule extends QuireModule {
	readonly id = "custom-commands" as const;
	readonly name = "Pinned commands";
	readonly description =
		"Put any command, from Obsidian or another plugin, in the selection toolbar, the slash menu, the right-click menu or a note's header.";
	readonly category = "files" as const;
	readonly conflicts: Conflict[] = [{ id: "cmdr", name: "Commander" }];

	onload(): void {
		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu) => {
				for (const pinned of this.pinned("editorMenu")) {
					const command = findCommand(this.app, pinned.id);
					if (!command) continue;
					menu.addItem((item) =>
						item
							.setTitle(command.name)
							.setIcon(pinned.icon)
							.setSection("quire-pinned")
							.onClick(() => runCommand(this.app, command.id)),
					);
				}
			}),
		);
		this.app.workspace.onLayoutReady(() => this.drawHeaders());
		this.registerEvent(this.app.workspace.on("layout-change", () => this.drawHeaders()));
	}

	onunload(): void {
		for (const el of Array.from(document.querySelectorAll(`.${HEADER_CLASS}`))) el.remove();
	}

	onSettingsChanged(): void {
		this.drawHeaders();
	}

	pinned(place: Place): PinnedCommand[] {
		return this.plugin.data.pinned[place];
	}

	/** Pinned commands as slash menu items. */
	slashItems(): InsertItem[] {
		return this.pinned("slash").flatMap((pinned): InsertItem[] => {
			const command = findCommand(this.app, pinned.id);
			if (!command) return [];
			return [
				{
					id: `pinned-${command.id}`,
					name: command.name,
					icon: pinned.icon,
					category: "custom",
					aliases: [command.id],
					run: (ctx) => {
						runCommand(ctx.app, command.id);
					},
				},
			];
		});
	}

	/** Pinned commands for the selection toolbar, with their names and icons. */
	toolbarButtons(): { name: string; icon: string; run: () => void }[] {
		return this.pinned("toolbar").flatMap((pinned) => {
			const command = findCommand(this.app, pinned.id);
			return command ? [{ name: command.name, icon: pinned.icon, run: () => void runCommand(this.app, command.id) }] : [];
		});
	}

	/** Puts the pinned header buttons on every open note. */
	private drawHeaders(): void {
		const pinned = this.pinned("viewHeader");
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (!(leaf.view instanceof MarkdownView)) return;
			const view = leaf.view;
			const actions = view.containerEl.querySelector(".view-actions");
			const existing = Array.from(actions?.querySelectorAll<HTMLElement>(`.${HEADER_CLASS}`) ?? []);
			const key = JSON.stringify(pinned);
			if (existing.length === pinned.length && existing.every((el) => el.dataset.quirePinned === key)) return;
			for (const el of existing) el.remove();
			// addAction puts each button first, so add them last to first.
			for (const item of [...pinned].reverse()) {
				const command = findCommand(this.app, item.id);
				if (!command) continue;
				const el = view.addAction(item.icon, command.name, () => runCommand(this.app, command.id));
				el.addClass(HEADER_CLASS);
				el.dataset.quirePinned = key;
			}
		});
	}

	settingItems(): SettingDefinitionItem[] {
		return PLACES.map(
			(place): SettingDefinitionItem => ({
				type: "list",
				heading: place.name,
				emptyState: place.desc,
				items: this.pinned(place.id).map((pinned, index) => ({
					name: findCommand(this.app, pinned.id)?.name ?? `${pinned.id} (not available)`,
					id: `${place.id}-${index}-${pinned.id}`,
					render: (setting) => {
						const icon = createSpan({ cls: "quire-pinned-icon" });
						setIcon(icon, pinned.icon);
						setting.nameEl.prepend(icon);
						setting.addExtraButton((b) =>
							b
								.setIcon("shapes")
								.setTooltip("Change icon")
								.onClick(() =>
									new IconIdPicker(this.app, (icon) => {
										pinned.icon = icon;
										void this.saveAndRefresh();
									}).open(),
								),
						);
					},
				})),
				onDelete: (index) => {
					this.pinned(place.id).splice(index, 1);
					void this.saveAndRefresh();
				},
				onReorder: (from, to) => {
					const list = this.pinned(place.id);
					const [moved] = list.splice(from, 1);
					list.splice(to, 0, moved);
					void this.saveAndRefresh();
				},
				addItem: {
					name: "Add command",
					action: () =>
						new CommandPicker(this.app, (command) => {
							this.pinned(place.id).push({ id: command.id, icon: command.icon ?? "terminal-square" });
							void this.saveAndRefresh();
						}).open(),
				},
			}),
		);
	}

	private async saveAndRefresh(): Promise<void> {
		await this.plugin.saveSettings();
		this.plugin.settingTab.update();
	}
}

/** Picks one of Obsidian's line icons by name. */
class IconIdPicker extends FuzzySuggestModal<string> {
	constructor(
		app: App,
		private readonly onChoose: (icon: string) => void,
	) {
		super(app);
		this.setPlaceholder("Choose an icon…");
	}

	getItems(): string[] {
		return getIconIds()
			.filter((id) => id.startsWith("lucide-"))
			.map((id) => id.slice("lucide-".length))
			.sort();
	}

	getItemText(icon: string): string {
		return icon.replace(/-/g, " ");
	}

	renderSuggestion(match: FuzzyMatch<string>, el: HTMLElement): void {
		el.addClass("mod-complex");
		setIcon(el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" }), match.item);
		el.createDiv({ cls: "suggestion-content" }).createDiv({ cls: "suggestion-title", text: this.getItemText(match.item) });
	}

	onChooseItem(icon: string): void {
		this.onChoose(icon);
	}
}
