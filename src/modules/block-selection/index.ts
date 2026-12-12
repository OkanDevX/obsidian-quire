import type { Extension } from "@codemirror/state";
import type { SettingDefinitionItem } from "obsidian";
import { type Conflict, QuireModule } from "../../core/module";
import { blockSelectionKeys, shiftClickExtends } from "./keys";
import { marqueeSelection } from "./marquee";
import { blockSelectionState } from "./state";

/** Select whole blocks with the mouse or Esc, then move, change or delete them together. */
export class BlockSelectionModule extends QuireModule {
	readonly id = "block-selection" as const;
	readonly name = "Block selection";
	readonly description =
		"Drag from the margin to select several blocks, as in Notion, then drag them by their handle, change them from the block menu, or copy, cut, duplicate, indent and delete them with the keyboard.";
	readonly category = "writing" as const;
	readonly desktopOnly = true;

	readonly conflicts: Conflict[] = [];

	editorExtensions(): Extension[] {
		return [
			blockSelectionState(),
			marqueeSelection(),
			shiftClickExtends(),
			blockSelectionKeys({ escapeSelects: () => this.plugin.data.blockSelection.escapeSelects && !this.vimMode() }),
		];
	}

	private vimMode(): boolean {
		return (this.app.vault as unknown as { getConfig?(key: string): unknown }).getConfig?.("vimMode") === true;
	}

	settingItems(): SettingDefinitionItem[] {
		return [
			{
				type: "group",
				heading: "Selecting blocks",
				items: [
					{
						name: "Esc selects the current block",
						desc: "Press Esc while typing to select the block the cursor is in; Esc again leaves it. Off in Vim mode, where Esc has its own job.",
						control: { type: "toggle", key: "blockSelection.escapeSelects" },
					},
				],
			},
		];
	}
}
