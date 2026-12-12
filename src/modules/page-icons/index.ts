import { MarkdownView, type SettingDefinitionItem, TFile } from "obsidian";
import { CANOPY } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { KEYS } from "../../page/cover-source";

/** An emoji, line icon or image above the note's title. */
export class PageIconsModule extends QuireModule {
	readonly id = "page-icons" as const;
	readonly name = "Page icons";
	readonly description = "An emoji, a line icon or an image above the note's title. Stored in the note's properties.";
	readonly category = "page" as const;
	readonly conflicts: Conflict[] = [CANOPY];

	onload(): void {
		const header = this.plugin.pageHeader;
		const withFile = (fn: (file: TFile) => void) => (checking: boolean) => {
			const file = this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
			if (!file) return false;
			if (!checking) fn(file);
			return true;
		};

		this.addCommand({
			id: "change-icon",
			name: "Add or change icon",
			icon: "smile-plus",
			checkCallback: withFile((f) => header.openIconPicker(f)),
		});
		this.addCommand({
			id: "remove-icon",
			name: "Remove icon",
			icon: "smile",
			checkCallback: withFile((f) => void header.removeIcon(f)),
		});

		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, file) => {
				if (!(file instanceof TFile) || file.extension !== "md") return;
				const hasIcon = header.frontmatter(file)?.[KEYS.icon] != null;
				menu.addItem((item) =>
					item
						.setTitle(hasIcon ? "Change icon" : "Add icon")
						.setIcon("smile-plus")
						.setSection("quire")
						.onClick(() => header.openIconPicker(file)),
				);
			}),
		);
	}

	settingItems(): SettingDefinitionItem[] {
		return [
			{
				type: "group",
				heading: "Icon",
				items: [
					{
						name: "Icon size",
						desc: "Size of the page icon.",
						control: { type: "slider", key: "page.iconSize", min: 40, max: 120, step: 4, displayFormat: (v: number) => `${v}px` },
					},
				],
			},
		];
	}
}
