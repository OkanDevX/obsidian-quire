/**
 * Keys while blocks are selected: delete, cut, duplicate, indent, move the
 * selection, extend it, or leave it. Copy is the editor's own, since the
 * selected blocks are its selection. Esc outside a block selection selects
 * the block under the cursor, as in Notion.
 */

import { indentUnit } from "@codemirror/language";
import { type Extension, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { blockAt, handleBlockAt, isBlank, type LineRange } from "../../editor/blocks";
import { deleteBlock } from "../../editor/ops";
import { blockSelectionField, blocksOf, clearBlockSelection, selectBlocks, selectedBlockLines } from "./state";

/** The block on the closest non-blank line from `line` in `step` direction, or null at the end of the note. */
function blockFrom(view: EditorView, line: number, step: 1 | -1): LineRange | null {
	const doc = view.state.doc;
	for (let n = line; n >= 1 && n <= doc.lines; n += step) {
		if (!isBlank(doc.line(n).text)) return handleBlockAt(doc, n);
	}
	return null;
}

function linesText(view: EditorView, range: LineRange): string {
	const doc = view.state.doc;
	return doc.sliceString(doc.line(range.start).from, doc.line(range.end).to);
}

/** Runs `run` with the selected lines; does nothing (letting the key through) without a block selection. */
const withSelection = (run: (view: EditorView, lines: LineRange) => boolean) => (view: EditorView) => {
	const lines = selectedBlockLines(view.state);
	return lines ? run(view, lines) : false;
};

const moveSelection = (step: 1 | -1) =>
	withSelection((view, lines) => {
		const next = blockFrom(view, step === 1 ? lines.end + 1 : lines.start - 1, step);
		if (next) selectBlocks(view, next);
		return true;
	});

const extendSelection = (step: 1 | -1) =>
	withSelection((view, lines) => {
		const anchorAtStart = view.state.field(blockSelectionField, false)?.anchorAtStart ?? true;
		const blocks = blocksOf(view.state, lines);
		const growsDown = step === 1;
		if (anchorAtStart === growsDown || blocks.length === 1) {
			// Grow on the moving side; with a single block, the moving side follows the key.
			const next = blockFrom(view, growsDown ? lines.end + 1 : lines.start - 1, step);
			if (!next) return true;
			selectBlocks(view, growsDown ? { start: lines.start, end: next.end } : { start: next.start, end: lines.end }, growsDown);
		} else {
			// Shrink from the moving side.
			const kept = growsDown ? { start: blocks[1].start, end: lines.end } : { start: lines.start, end: blocks[blocks.length - 2].end };
			selectBlocks(view, kept, anchorAtStart);
		}
		return true;
	});

const duplicate = withSelection((view, lines) => {
	const doc = view.state.doc;
	const text = linesText(view, lines);
	const at = doc.line(lines.end).to;
	view.dispatch({ changes: { from: at, insert: `\n${text}` }, userEvent: "input" });
	const count = lines.end - lines.start + 1;
	selectBlocks(view, { start: lines.end + 1, end: lines.end + count });
	return true;
});

const cut = withSelection((view, lines) => {
	void navigator.clipboard.writeText(linesText(view, lines));
	deleteBlock(view);
	return true;
});

const indent = (outdent: boolean) =>
	withSelection((view, lines) => {
		const { state } = view;
		const unit = state.facet(indentUnit);
		const changes = [];
		for (let n = lines.start; n <= lines.end; n++) {
			const line = state.doc.line(n);
			if (isBlank(line.text)) continue;
			if (!outdent) {
				changes.push({ from: line.from, insert: unit });
				continue;
			}
			const lead = /^(\t| {1,4})/.exec(line.text)?.[0] ?? "";
			const remove = line.text.startsWith(unit) ? unit.length : lead.length;
			if (remove > 0) changes.push({ from: line.from, to: line.from + remove });
		}
		if (changes.length === 0) return true;
		view.dispatch({ changes, userEvent: outdent ? "delete.dedent" : "input.indent" });
		selectBlocks(view, lines);
		return true;
	});

export interface BlockKeysOptions {
	/** Esc selects the block under the cursor. */
	escapeSelects: () => boolean;
}

export function blockSelectionKeys(options: BlockKeysOptions): Extension {
	const escape = (view: EditorView) => {
		if (clearBlockSelection(view)) return true;
		if (!options.escapeSelects()) return false;
		const range = view.state.selection.main;
		if (!range.empty) return false;
		const doc = view.state.doc;
		const lineNo = doc.lineAt(range.head).number;
		const block = handleBlockAt(doc, lineNo) ?? (isBlank(doc.line(lineNo).text) ? null : blockAt(doc, lineNo));
		return block ? selectBlocks(view, block) : false;
	};

	return [
		Prec.highest(
			keymap.of([
				{ key: "Escape", run: escape },
				{ key: "Backspace", run: withSelection((view) => deleteBlock(view)) },
				{ key: "Delete", run: withSelection((view) => deleteBlock(view)) },
				// No preventDefault here: it would block the key even when there is no block selection,
				// and Ctrl+X would stop cutting text. A command that runs prevents the default itself.
				{ key: "Mod-x", run: cut },
				{ key: "Mod-Shift-d", run: duplicate },
				{ key: "Tab", run: indent(false) },
				{ key: "Shift-Tab", run: indent(true) },
				{ key: "ArrowDown", run: moveSelection(1) },
				{ key: "ArrowUp", run: moveSelection(-1) },
				{ key: "Shift-ArrowDown", run: extendSelection(1) },
				{ key: "Shift-ArrowUp", run: extendSelection(-1) },
				{ key: "Enter", run: withSelection((view) => clearBlockSelection(view)) },
			]),
		),
		// Typing while blocks are selected would replace them all; ignore it, as Notion does.
		EditorView.domEventHandlers({
			keydown(event, view) {
				if (!selectedBlockLines(view.state)) return false;
				if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return false;
				event.preventDefault();
				return true;
			},
		}),
	];
}

/** Shift+click while blocks are selected extends the selection to the clicked block. */
export function shiftClickExtends(): Extension {
	return EditorView.domEventHandlers({
		mousedown(event, view) {
			if (!event.shiftKey || event.button !== 0) return false;
			const lines = selectedBlockLines(view.state);
			if (!lines) return false;
			const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
			if (pos === null) return false;
			const clicked = handleBlockAt(view.state.doc, view.state.doc.lineAt(pos).number);
			if (!clicked) return false;
			const range = clicked.start < lines.start ? { start: clicked.start, end: lines.end } : { start: lines.start, end: Math.max(lines.end, clicked.end) };
			selectBlocks(view, range, clicked.start >= lines.start);
			event.preventDefault();
			return true;
		},
	});
}

