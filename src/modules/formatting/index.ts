import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SettingDefinitionItem } from "obsidian";
import { getEditorView } from "../../editor/editor-view";
import { buildKeymap } from "../../editor/keymap";
import { toggleWrap } from "../../editor/ops";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { shortcutDescription } from "../../core/setting-helpers";

/** Underline, which Markdown lacks, and shortcuts for highlight and strikethrough. */
export class FormattingModule extends QuireModule {
	readonly id = "formatting" as const;
	readonly name = "Formatting";
	readonly description = "Underline, plus commands and shortcuts for highlight, strikethrough and inline code.";
	readonly category = "formatting" as const;
	readonly conflicts: Conflict[] = [BLOCKWISE];

	onload(): void {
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
		editorCommand("toggle-underline", "Toggle underline", "underline", (v) => toggleWrap(v, "<u>", "</u>"));
		editorCommand("toggle-highlight", "Toggle highlight", "highlighter", (v) => toggleWrap(v, "==", "=="));
		editorCommand("toggle-strikethrough", "Toggle strikethrough", "strikethrough", (v) => toggleWrap(v, "~~", "~~"));
		editorCommand("toggle-inline-code", "Toggle inline code", "code", (v) => toggleWrap(v, "`", "`"));
	}

	editorExtensions(): Extension[] {
		return [
			buildKeymap({
				groups: { formatting: this.plugin.data.formatting.shortcuts, blocks: false, turnInto: false },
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
						name: "Formatting shortcuts",
						desc: shortcutDescription("Every action is also a command, so you can give it another hotkey in Settings → Hotkeys.", "formatting"),
						control: { type: "toggle", key: "formatting.shortcuts" },
					},
				],
			},
		];
	}
}
