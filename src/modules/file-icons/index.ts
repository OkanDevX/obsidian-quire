import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
	type App,
	debounce,
	FuzzySuggestModal,
	MarkdownPreviewRenderer,
	MarkdownView,
	Notice,
	type SettingDefinitionItem,
	type TAbstractFile,
	TFile,
	TFolder,
} from "obsidian";
import type { FolderRule } from "../../core/data";
import { type Conflict, QuireModule } from "../../core/module";
import { type IconSource, resolveIcon } from "../../page/cover-source";
import type { IconTarget } from "../../page/icon-picker";
import { readIconize } from "./iconize";
import { iconsChanged, linkIconsExtension, linkIconsPostProcessor, type LinkIconHost } from "./links";
import { clearPlaces, drawExplorerIcons, drawTabIcons } from "./places";
import { createIconEl, iconKey } from "./render";
import { IconStore } from "./store";

/** Icons for files and folders: in the file explorer, in tabs and in front of links. */
export class FileIconsModule extends QuireModule {
	readonly id = "file-icons" as const;
	readonly name = "File icons";
	readonly description =
		"Icons for notes, folders and other files, shown in the file explorer, in tabs and in front of links. A note uses its page icon.";
	readonly category = "files" as const;
	readonly conflicts: Conflict[] = [
		{ id: "obsidian-icon-folder", name: "Iconize" },
		{ id: "iconic", name: "Iconic" },
		{ id: "another-iconize", name: "another-iconize" },
	];

	readonly store = new IconStore(
		this.app,
		() => this.plugin.data.icons,
		() => this.plugin.saveData(this.plugin.data),
	);

	/** Last icon seen for each changed note, to tell when its icon really changed. */
	private readonly known = new Map<string, string>();
	private readonly redrawSoon = debounce(() => this.redraw(false), 100, true);

	private readonly linkHost: LinkIconHost = {
		app: this.app,
		enabled: () => this.plugin.data.icons.showInLinks,
		iconOf: (file) => this.store.iconOf(file),
	};

	onload(): void {
		const { workspace, vault, metadataCache } = this.app;
		workspace.onLayoutReady(() => this.redraw(false));
		this.registerEvent(workspace.on("layout-change", () => this.redrawSoon()));
		this.registerEvent(workspace.on("file-open", () => this.redrawSoon()));
		this.registerEvent(vault.on("create", () => this.redrawSoon()));
		this.registerEvent(
			vault.on("rename", (file, oldPath) => {
				void this.store.renamed(file, oldPath).then(() => this.redrawSoon());
			}),
		);
		this.registerEvent(
			vault.on("delete", (file) => {
				void this.store.deleted(file).then(() => this.redrawSoon());
			}),
		);
		this.registerEvent(
			metadataCache.on("changed", (file) => {
				// Notes are saved as you type; only redraw when the icon itself changed.
				const source = this.store.iconOf(file);
				const key = source ? iconKey(source) : "";
				const before = this.known.get(file.path);
				this.known.set(file.path, key);
				if (before !== undefined ? before !== key : key !== "") this.redraw(true);
			}),
		);

		const postProcessor = linkIconsPostProcessor(this.linkHost);
		MarkdownPreviewRenderer.registerPostProcessor(postProcessor);
		this.register(() => MarkdownPreviewRenderer.unregisterPostProcessor(postProcessor));

		this.addCommand({
			id: "change-file-icon",
			name: "Change icon of the current file",
			icon: "smile-plus",
			checkCallback: (checking) => {
				const file = workspace.getActiveFile();
				if (!file) return false;
				if (!checking) this.pickIconFor(file);
				return true;
			},
		});

		this.registerEvent(
			workspace.on("file-menu", (menu, file) => {
				// Notes get "Add icon" from the Page icons module when it is on.
				if (file instanceof TFile && file.extension === "md" && this.plugin.isEnabled("page-icons")) return;
				const has = this.hasOwnIcon(file);
				menu.addItem((item) =>
					item
						.setTitle(has ? "Change icon" : "Add icon")
						.setIcon("smile-plus")
						.setSection("quire")
						.onClick(() => this.pickIconFor(file)),
				);
			}),
		);
	}

	onunload(): void {
		clearPlaces();
		this.known.clear();
		this.refreshLinkIcons();
	}

	onSettingsChanged(): void {
		this.redraw(true);
	}

	editorExtensions(): Extension[] {
		return [linkIconsExtension(this.linkHost)];
	}

	/**
	 * Draws the icons in the explorer and the tabs again, and with `links` the
	 * link icons in open notes too. Links only need it when an icon changed,
	 * and redrawing a Reading view is not free.
	 */
	redraw(links: boolean): void {
		const s = this.plugin.data.icons;
		const iconOf = (file: TAbstractFile): IconSource | null => this.store.iconOf(file);
		const none = () => null;
		drawExplorerIcons(this.app, s.showInExplorer ? iconOf : none);
		drawTabIcons(this.app, s.showInTabs ? iconOf : none);
		if (links) this.refreshLinkIcons();
	}

	/** Asks open editors and reading views to draw their link icons again. */
	private refreshLinkIcons(): void {
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (!(leaf.view instanceof MarkdownView)) return;
			const cm = (leaf.view.editor as unknown as { cm?: EditorView }).cm;
			cm?.dispatch({ effects: iconsChanged.of(null) });
			if (leaf.view.getMode() === "preview") leaf.view.previewMode.rerender(true);
		});
	}

	private hasOwnIcon(file: TAbstractFile): boolean {
		if (file instanceof TFile && file.extension === "md") {
			return this.app.metadataCache.getFileCache(file)?.frontmatter?.icon != null || this.store.stored(file.path) !== null;
		}
		return this.store.stored(file.path) !== null;
	}

	/** Opens the icon picker for a file or folder. A note's icon goes in its frontmatter. */
	pickIconFor(file: TAbstractFile): void {
		const header = this.plugin.pageHeader;
		if (file instanceof TFile && file.extension === "md") {
			header.openIconPicker(file);
			return;
		}
		header.pickIcon({
			sourcePath: "",
			current: () => this.store.stored(file.path)?.icon ?? null,
			set: async (icon, color) => {
				await this.store.setStored(file.path, { icon, color });
				this.redraw(true);
			},
			remove: async () => {
				await this.store.setStored(file.path, null);
				this.redraw(true);
			},
		});
	}

	settingItems(): SettingDefinitionItem[] {
		const rules = this.plugin.data.icons.rules;
		return [
			{
				type: "group",
				heading: "Where icons show",
				items: [
					{ name: "File explorer", desc: "Next to the names of files and folders.", control: { type: "toggle", key: "icons.showInExplorer" } },
					{ name: "Tabs", desc: "In front of the note's name in its tab.", control: { type: "toggle", key: "icons.showInTabs" } },
					{
						name: "Links",
						desc: "In front of links to notes that have an icon, in Live Preview and Reading view.",
						control: { type: "toggle", key: "icons.showInLinks" },
					},
				],
			},
			{
				type: "list",
				heading: "Note icons by folder",
				emptyState: "No rules yet. A rule gives every note in a folder, and in its subfolders, an icon, unless the note has its own.",
				items: rules.map((rule, index) => ({
					name: rule.folder || "/",
					id: `rule-${index}-${rule.folder}`,
					render: (setting) => {
						const preview = resolveIcon(this.app, rule.icon, "", rule.color);
						if (preview) setting.nameEl.prepend(createIconEl(preview, "quire-rule-icon"));
						setting.addExtraButton((b) => b.setIcon("smile-plus").setTooltip("Change icon").onClick(() => this.pickRuleIcon(rule)));
					},
				})),
				onDelete: (index) => {
					rules.splice(index, 1);
					void this.saveAndRefresh();
				},
				addItem: { name: "Add rule", action: () => this.addRule() },
			},
			{
				type: "group",
				heading: "Import",
				items: [
					{
						name: "Import icons from Iconize",
						desc: "Copy the icons you set with Iconize. Lucide icons and emoji carry over; icons from other icon packs are skipped. Your notes are not changed.",
						render: (setting) => {
							setting.addButton((b) => b.setButtonText("Import").onClick(() => void this.importIconize()));
						},
					},
				],
			},
		];
	}

	private addRule(): void {
		new FolderPicker(this.app, (folder) => {
			const rule: FolderRule = { folder: folder.isRoot() ? "" : folder.path, icon: "📄", color: null };
			this.pickRuleIcon(rule, true);
		}).open();
	}

	private pickRuleIcon(rule: FolderRule, isNew = false): void {
		const target: IconTarget = {
			sourcePath: "",
			current: () => (isNew ? null : rule.icon),
			set: async (icon, color) => {
				rule.icon = icon;
				rule.color = color;
				if (isNew) this.plugin.data.icons.rules.push(rule);
				await this.saveAndRefresh();
			},
			remove: async () => {
				const rules = this.plugin.data.icons.rules;
				const index = rules.indexOf(rule);
				if (index >= 0) rules.splice(index, 1);
				await this.saveAndRefresh();
			},
		};
		this.plugin.pageHeader.pickIcon(target);
	}

	private async saveAndRefresh(): Promise<void> {
		await this.plugin.saveData(this.plugin.data);
		this.redraw(true);
		this.plugin.settingTab.update();
	}

	private async importIconize(): Promise<void> {
		const found = await readIconize(this.app);
		if (!found) {
			new Notice("Found no Iconize settings in this vault.");
			return;
		}
		const paths = this.plugin.data.icons.paths;
		let added = 0;
		for (const [path, icon] of Object.entries(found.icons)) {
			if (paths[path]) continue;
			paths[path] = icon;
			added++;
		}
		await this.saveAndRefresh();
		const notes = [`Imported ${added} icon${added === 1 ? "" : "s"} from Iconize.`];
		if (found.skipped > 0) notes.push(`${found.skipped} from other icon packs were skipped.`);
		if (found.rules > 0) notes.push(`Its ${found.rules} name rule${found.rules === 1 ? " was" : "s were"} not copied; add folder rules here instead.`);
		new Notice(notes.join(" "));
	}
}

class FolderPicker extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private readonly onChoose: (folder: TFolder) => void,
	) {
		super(app);
		this.setPlaceholder("Choose a folder…");
	}

	getItems(): TFolder[] {
		return this.app.vault.getAllFolders(true);
	}

	getItemText(folder: TFolder): string {
		return folder.isRoot() ? "/" : folder.path;
	}

	onChooseItem(folder: TFolder): void {
		this.onChoose(folder);
	}
}
