import type { Extension } from "@codemirror/state";
import { blockContentRanges } from "../../editor/ops";
import { addSubmenu } from "../../editor/menus";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { addBlockColorItems } from "../colors/colors";
import { zoomInAt } from "../outliner/zoom";
import { blockHandles } from "./block-handles";

/** `+` and `⋮⋮` next to the block under the mouse, with drag and drop. */
export class BlockHandlesModule extends QuireModule {
	readonly id = "block-handles" as const;
	readonly name = "Block handles";
	readonly description =
		"Show + and ⋮⋮ next to the block under the mouse: + adds a block, ⋮⋮ opens the block menu or moves the block when dragged.";
	readonly category = "writing" as const;
	readonly desktopOnly = true;
	readonly conflicts: Conflict[] = [BLOCKWISE];

	editorExtensions(): Extension[] {
		const colors = this.plugin.isEnabled("colors");
		return [
			blockHandles({
				enabled: () => true,
				opsOptions: () => this.plugin.opsOptions(),
				slashMenu: () => this.plugin.isEnabled("slash-menu"),
				zoomIn: this.plugin.isEnabled("outliner") && this.plugin.data.outliner.zoom ? zoomInAt : undefined,
				addBlockColorItems: colors
					? (menu, view, block) => {
							if (blockContentRanges(view.state.doc, block).length === 0) return;
							addSubmenu(menu, "Color", "baseline", (submenu) => addBlockColorItems(submenu, view, block, this.plugin.colorMemory));
						}
					: undefined,
			}),
		];
	}
}
