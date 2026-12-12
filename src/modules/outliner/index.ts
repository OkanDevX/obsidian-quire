import type { Extension } from "@codemirror/state";
import type { SettingDefinitionItem } from "obsidian";
import { getEditorView } from "../../editor/editor-view";
import { formatKey } from "../../editor/keymap";
import { type Conflict, QuireModule } from "../../core/module";
import { bulletClickZooms, smartSelectAll, stickyListCursor, zoomKeys } from "./editing";
import { zoomExtension, zoomIn, zoomOut, zoomOutFully } from "./zoom";

/** Outliner comforts: zoom into a block, smarter select all, a cursor that stays with the text. */
export class OutlinerModule extends QuireModule {
	readonly id = "outliner" as const;
	readonly name = "Outliner";
	readonly description =
		"Zoom into a list item or heading to work on it alone, select a line and then its block with Ctrl+A, and keep the cursor after list bullets.";
	readonly category = "writing" as const;
	readonly conflicts: Conflict[] = [
		{ id: "obsidian-outliner", name: "Outliner" },
		{ id: "obsidian-zoom", name: "Zoom" },
	];

	onload(): void {
		const editorCommand = (id: string, name: string, icon: string, run: (view: NonNullable<ReturnType<typeof getEditorView>>) => boolean) =>
			this.addCommand({
				id,
				name,
				icon,
				editorCheckCallback: (checking, editor) => {
					const view = getEditorView(editor);
					if (!view || !this.plugin.data.outliner.zoom) return false;
					if (!checking) run(view);
					return true;
				},
			});
		editorCommand("zoom-in", "Zoom into block", "zoom-in", zoomIn);
		editorCommand("zoom-out", "Zoom out one level", "zoom-out", zoomOut);
		editorCommand("zoom-out-fully", "Zoom out to the whole note", "maximize", zoomOutFully);
	}

	editorExtensions(): Extension[] {
		const s = this.plugin.data.outliner;
		const extensions: Extension[] = [];
		if (s.zoom) {
			extensions.push(zoomExtension(), zoomKeys());
			if (s.bulletClickZooms) extensions.push(bulletClickZooms());
		}
		if (s.smartSelectAll) extensions.push(smartSelectAll());
		if (s.stickyCursor) extensions.push(stickyListCursor());
		return extensions;
	}

	settingItems(): SettingDefinitionItem[] {
		const zoomIn = formatKey("Mod-.");
		const zoomOut = formatKey("Mod-Shift-.");
		return [
			{
				type: "group",
				heading: "Zoom",
				items: [
					{
						name: "Zoom into blocks",
						desc: `Show only one list item with its nested items, or one heading with its section. ${zoomIn} zooms in, ${zoomOut} zooms out one level, and the breadcrumb above the block leads back. Also in the block menu (⋮⋮) and the command palette.`,
						control: { type: "toggle", key: "outliner.zoom" },
					},
					{
						name: "Click a bullet to zoom in",
						desc: "Clicking a list item's bullet zooms into that item.",
						control: { type: "toggle", key: "outliner.bulletClickZooms", disabled: () => !this.plugin.data.outliner.zoom },
					},
				],
			},
			{
				type: "group",
				heading: "Editing",
				items: [
					{
						name: "Smart select all",
						desc: `${formatKey("Mod-a")} first selects the text of the line, then the whole block with its nested items, then the whole note.`,
						control: { type: "toggle", key: "outliner.smartSelectAll" },
					},
					{
						name: "Keep the cursor after bullets",
						desc: "The cursor never lands before a list bullet or checkbox: clicks and Home go to the start of the text, and ← at the start of the text goes to the line above.",
						control: { type: "toggle", key: "outliner.stickyCursor" },
					},
				],
			},
		];
	}
}
