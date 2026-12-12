import type { EditorView } from "@codemirror/view";
import { type MarkdownPostProcessorContext, MarkdownView } from "obsidian";
import { getEditorView } from "../../editor/editor-view";
import { insertSnippet } from "../../editor/ops";
import { type Conflict, QuireModule } from "../../core/module";
import { ButtonBuilderModal } from "./builder";
import { buttonSource, renderButton } from "./button-block";

export const BUTTON_LANGUAGE = "quire-button";

/** Clickable buttons in notes that run a command, open a link or note, or create a note. */
export class ButtonsModule extends QuireModule {
	readonly id = "buttons" as const;
	readonly name = "Buttons";
	readonly description =
		"Buttons in notes that run a command, open a link or note, or create a note from a template. Insert one from the slash menu.";
	readonly category = "page" as const;
	readonly conflicts: Conflict[] = [{ id: "buttons", name: "Buttons" }];

	onload(): void {
		this.addCommand({
			id: "insert-button",
			name: "Insert button",
			icon: "mouse-pointer-click",
			editorCallback: (editor) => {
				const view = getEditorView(editor);
				if (view) this.openBuilder(view);
			},
		});
		this.rerenderNotes();
	}

	onunload(): void {
		this.rerenderNotes();
	}

	/**
	 * Draws a `quire-button` block. The plugin registers the block once, for its
	 * whole life (Obsidian cannot unregister one), so while this module is off
	 * the block shows as plain code.
	 */
	render(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
		if (!this.plugin.isEnabled("buttons")) {
			el.createEl("pre").createEl("code", { text: source });
			return;
		}
		renderButton(this.app, source, el.createDiv({ cls: "quire-button-block" }), ctx.sourcePath);
	}

	openBuilder(view: EditorView): void {
		const modal = new ButtonBuilderModal(this.app, (spec) => {
			insertSnippet(view, `\`\`\`${BUTTON_LANGUAGE}\n${buttonSource(spec)}\n\`\`\``, { blankLineBefore: true, lineAfter: true });
			view.focus();
		});
		modal.onCancel = () => view.focus();
		modal.open();
	}

	/** Draws the open notes again, so their buttons appear or turn back into code. */
	private rerenderNotes(): void {
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView && leaf.view.getMode() === "preview") leaf.view.previewMode.rerender(true);
		});
	}
}
