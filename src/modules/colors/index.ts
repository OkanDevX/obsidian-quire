import { getEditorView } from "../../editor/editor-view";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { applySelectionColor } from "./colors";

/**
 * Text and background colors. The colors live in the menus of the selection
 * toolbar and the block handles, which ask whether this module is on.
 */
export class ColorsModule extends QuireModule {
	readonly id = "colors" as const;
	readonly name = "Colors";
	readonly description =
		"Text colors, highlights and background colors from one menu in the selection toolbar and the block menu. Colors follow your theme, in light and dark mode.";
	readonly category = "formatting" as const;
	readonly conflicts: Conflict[] = [
		BLOCKWISE,
		{ id: "highlightr-plugin", name: "Highlightr" },
		{ id: "highlightr-plus", name: "Highlightr Plus" },
	];

	onload(): void {
		this.addCommand({
			id: "apply-last-color",
			name: "Apply last used color",
			icon: "baseline",
			editorCheckCallback: (checking, editor) => {
				const last = this.plugin.colorMemory.last();
				const view = getEditorView(editor);
				if (!last || !view) return false;
				if (!checking) applySelectionColor(view, last);
				return true;
			},
		});
	}
}
