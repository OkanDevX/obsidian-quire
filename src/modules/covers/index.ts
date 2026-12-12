import { MarkdownView, type SettingDefinitionItem, TFile } from "obsidian";
import { CANOPY } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { KEYS } from "../../page/cover-source";

/** A cover image or gradient above the note's title, with a soft fade. */
export class CoversModule extends QuireModule {
	readonly id = "covers" as const;
	readonly name = "Covers";
	readonly description = "A cover image, color or gradient at the top of a note, with an adjustable fade. Stored in the note's properties.";
	readonly category = "page" as const;
	readonly conflicts: Conflict[] = [
		CANOPY,
		{ id: "pexels-banner", name: "Pixel Banner" },
		{ id: "obsidian-banners", name: "Banners" },
		{ id: "banners-reloaded", name: "Banners Reloaded" },
	];

	onload(): void {
		const header = this.plugin.pageHeader;
		const withFile = (fn: (file: TFile) => void) => (checking: boolean) => {
			const file = this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
			if (!file) return false;
			if (!checking) fn(file);
			return true;
		};

		this.addCommand({
			id: "change-cover",
			name: "Add or change cover",
			icon: "image-plus",
			checkCallback: withFile((f) => header.openCoverPicker(f)),
		});
		this.addCommand({
			id: "remove-cover",
			name: "Remove cover",
			icon: "image-minus",
			checkCallback: withFile((f) => void header.removeCover(f)),
		});
		this.addCommand({
			id: "reposition-cover",
			name: "Reposition cover",
			icon: "move-vertical",
			checkCallback: (checking) => {
				const controller = header.activeRepositionable();
				if (!controller) return false;
				if (!checking) controller.startReposition();
				return true;
			},
		});

		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, file) => {
				if (!(file instanceof TFile) || file.extension !== "md") return;
				const hasCover = header.frontmatter(file)?.[KEYS.cover] != null;
				menu.addItem((item) =>
					item
						.setTitle(hasCover ? "Change cover" : "Add cover")
						.setIcon("image-plus")
						.setSection("quire")
						.onClick(() => header.openCoverPicker(file)),
				);
			}),
		);
	}

	settingItems(): SettingDefinitionItem[] {
		const px = (v: number) => `${v}px`;
		const percent = (v: number) => `${v}%`;
		return [
			{
				type: "group",
				heading: "Cover",
				items: [
					{
						name: "Style",
						desc: "Full width runs edge to edge. Inset leaves a small margin and rounds the corners.",
						control: { type: "dropdown", key: "page.style", options: { full: "Full width", inset: "Inset" } },
					},
					{
						name: "Height",
						desc: "Default height. A note can change it from the cover's Adjust panel.",
						control: { type: "slider", key: "page.height", min: 120, max: 480, step: 10, displayFormat: px },
					},
				],
			},
			{
				type: "group",
				heading: "Fade",
				items: [
					{
						name: "Fade size",
						desc: "How much of the cover, from the bottom, blends into the page. 0 turns the fade off.",
						control: { type: "slider", key: "page.fadeSize", min: 0, max: 100, step: 5, displayFormat: percent },
					},
					{
						name: "Fade strength",
						desc: "How far the bottom edge fades out. 100 blends it fully into the page.",
						control: { type: "slider", key: "page.fadeStrength", min: 0, max: 100, step: 5, displayFormat: percent },
					},
					{
						name: "Fade curve",
						desc: "Smooth eases in and out, so you never see where the fade starts. Linear fades at an even rate.",
						control: { type: "dropdown", key: "page.fadeCurve", options: { smooth: "Smooth", linear: "Linear" } },
					},
				],
			},
		];
	}
}
