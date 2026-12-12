import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { Editor, SettingDefinitionItem } from "obsidian";
import { BLOCK_TYPES } from "../../editor/blocks";
import { patchCtrlEnter } from "../../editor/ctrl-enter";
import { getEditorView } from "../../editor/editor-view";
import { buildKeymap } from "../../editor/keymap";
import { duplicateBlock, insertLine, moveBlock, turnInto } from "../../editor/ops";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { shortcutDescription } from "../../core/setting-helpers";
import { TurnIntoModal } from "./turn-into-modal";

/** "Turn into", and inserting, duplicating and moving blocks, with commands and shortcuts. */
export class BlockActionsModule extends QuireModule {
	readonly id = "block-actions" as const;
	readonly name = "Block actions";
	readonly description = "Turn a block into another type, and insert, duplicate and move blocks, from commands and keyboard shortcuts.";
	readonly category = "writing" as const;
	readonly conflicts: Conflict[] = [BLOCKWISE];

	onload(): void {
		this.registerCommands();
		this.register(patchCtrlEnter(this.app, () => this.plugin.data.blockActions.blockShortcuts));
		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				menu.addItem((item) =>
					item
						.setTitle("Turn into…")
						.setIcon("repeat")
						.setSection("quire")
						.onClick(() => this.openTurnInto(editor)),
				);
			}),
		);
	}

	editorExtensions(): Extension[] {
		const s = this.plugin.data.blockActions;
		return [
			buildKeymap({
				groups: { formatting: false, blocks: s.blockShortcuts, turnInto: s.turnIntoShortcuts },
				options: () => this.plugin.opsOptions(),
			}),
		];
	}

	settingItems(): SettingDefinitionItem[] {
		return [
			{
				type: "group",
				heading: "Keyboard shortcuts",
				items: [
					{
						name: "Insert, duplicate and move blocks",
						desc: shortcutDescription("Every action is also a command, so you can give it another hotkey in Settings → Hotkeys.", "blocks"),
						control: { type: "toggle", key: "blockActions.blockShortcuts" },
					},
					{
						name: "Turn into",
						desc: shortcutDescription("Change the type of the block the cursor is in.", "turnInto"),
						control: { type: "toggle", key: "blockActions.turnIntoShortcuts" },
					},
				],
			},
		];
	}

	private openTurnInto(editor: Editor): void {
		const view = getEditorView(editor);
		if (!view) return;
		new TurnIntoModal(this.app, (type) => {
			turnInto(view, type.id, this.plugin.opsOptions());
			view.focus();
		}).open();
	}

	private registerCommands(): void {
		const editorCommand = (id: string, name: string, icon: string, run: (view: EditorView) => void) =>
			this.addCommand({
				id,
				name,
				icon,
				editorCallback: (editor) => {
					const view = getEditorView(editor);
					if (view) run(view);
				},
			});

		this.addCommand({
			id: "turn-into",
			name: "Turn into…",
			icon: "repeat",
			editorCallback: (editor) => this.openTurnInto(editor),
		});
		for (const type of BLOCK_TYPES) {
			editorCommand(`turn-into-${type.id}`, `Turn into ${type.name.toLowerCase()}`, type.icon, (view) =>
				turnInto(view, type.id, this.plugin.opsOptions()),
			);
		}
		editorCommand("insert-line-below", "Insert line below", "arrow-down-to-line", (v) => insertLine(v, true));
		editorCommand("insert-line-above", "Insert line above", "arrow-up-to-line", (v) => insertLine(v, false));
		editorCommand("duplicate-block", "Duplicate block", "copy", (v) => duplicateBlock(v));
		editorCommand("move-block-up", "Move block up", "arrow-up", (v) => moveBlock(v, "up"));
		editorCommand("move-block-down", "Move block down", "arrow-down", (v) => moveBlock(v, "down"));
	}
}
