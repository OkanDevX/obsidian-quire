import type { Extension } from "@codemirror/state";
import { toolbarShortcut } from "../../editor/shortcut-labels";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { addSelectionColorItems } from "../colors/colors";
import { selectionToolbar } from "./selection-toolbar";

/** Floating toolbar above selected text. */
export class SelectionToolbarModule extends QuireModule {
	readonly id = "selection-toolbar" as const;
	readonly name = "Selection toolbar";
	readonly description = "Show a toolbar above selected text to format it or change the block type.";
	readonly category = "formatting" as const;
	readonly desktopOnly = true;
	readonly conflicts: Conflict[] = [
		BLOCKWISE,
		{ id: "editing-toolbar", name: "Editing Toolbar" },
		{ id: "cmenu-plugin", name: "cMenu" },
	];

	editorExtensions(): Extension[] {
		const colors = this.plugin.isEnabled("colors");
		return [
			selectionToolbar({
				app: this.app,
				enabled: () => true,
				opsOptions: () => this.plugin.opsOptions(),
				addColorItems: colors ? (menu, view) => addSelectionColorItems(menu, view, this.plugin.colorMemory) : undefined,
				shortcut: (id) => toolbarShortcut(this.app, id, this.plugin.shortcutGroups()),
				extraButtons: () => this.plugin.pinnedToolbarButtons(),
			}),
		];
	}
}
