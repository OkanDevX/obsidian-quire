import type { EditorView } from "@codemirror/view";

/**
 * True for the editor of a table cell. Obsidian edits each cell of a table
 * in a small editor of its own, which only holds inline Markdown.
 */
export function isTableCell(view: EditorView): boolean {
	return view.dom.closest(".table-cell-wrapper") !== null;
}

/**
 * True for the editor of a note tab. Canvas cards, hover previews, notes
 * embedded in other notes and table cells also use editors; Quire's handles
 * and hints stay out of those.
 */
export function isNoteEditor(view: EditorView): boolean {
	const dom = view.dom;
	return (
		dom.closest('.workspace-leaf-content[data-type="markdown"]') !== null &&
		dom.closest(".markdown-embed, .hover-popover") === null &&
		!isTableCell(view)
	);
}
