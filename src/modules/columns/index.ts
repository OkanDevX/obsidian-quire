import { getEditorView } from "../../editor/editor-view";
import { insertSnippet } from "../../editor/ops";
import { type Conflict, QuireModule } from "../../core/module";
import { columnsSnippet } from "../slash-menu/items";

const BODY_CLASS = "quire-columns";

/**
 * Columns, stored as callouts so a note stays readable everywhere:
 *
 *     > [!columns]
 *     > > [!column]
 *     > > Left
 *     >
 *     > > [!column|60]
 *     > > Right, 60% wide
 *
 * The layout is plain CSS on Obsidian's own callout markup (styles.css), so it
 * is the same in Live Preview and Reading view. Links inside count as links,
 * unlike in a code block. Without Quire the columns show as nested callouts.
 */
export class ColumnsModule extends QuireModule {
	readonly id = "columns" as const;
	readonly name = "Columns";
	readonly description =
		"Put blocks side by side. Columns are callouts, so notes stay readable without Quire, and links inside them count. Insert them from the slash menu.";
	readonly category = "page" as const;
	readonly conflicts: Conflict[] = [
		{ id: "multi-column-markdown", name: "Multi-Column Markdown" },
		{ id: "obsidian-columns", name: "Columns" },
		{ id: "basic-columns", name: "Basic Columns" },
		{ id: "columns-callout", name: "Columns Callout" },
		{ id: "column-flow", name: "Column Flow" },
		{ id: "colify", name: "Colify" },
	];

	onload(): void {
		document.body.addClass(BODY_CLASS);
		this.register(() => document.body.removeClass(BODY_CLASS));

		for (const count of [2, 3]) {
			this.addCommand({
				id: `insert-columns-${count}`,
				name: `Insert ${count} columns`,
				icon: count === 2 ? "columns-2" : "columns-3",
				editorCallback: (editor) => {
					const view = getEditorView(editor);
					if (!view) return;
					const snippet = columnsSnippet(count);
					insertSnippet(view, snippet.text, { blankLineBefore: true, cursor: snippet.cursor });
				},
			});
		}
	}
}
