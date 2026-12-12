/**
 * Block selection: whole blocks selected as blocks, as in Notion, rather than
 * as text.
 *
 * Under the hood the editor's own selection covers the blocks from the start
 * of their first line to the end of their last, so copy, Turn into, colors,
 * duplicate, move and delete all work on them as they do on selected text.
 * This field remembers that the selection is a block selection; it ends as
 * soon as the selection changes to anything else. Each block is drawn with a
 * highlight of its own, and the text selection and cursor are hidden.
 */

import { EditorSelection, type EditorState, type Extension, StateEffect, StateField } from "@codemirror/state";
import { EditorView, layer, type LayerMarker, RectangleMarker } from "@codemirror/view";
import { handleBlockAt, isBlank, type LineRange } from "../../editor/blocks";

interface BlockSelection {
	from: number;
	to: number;
	/** The line the selection grows from with Shift+arrows: its first block, or its last. */
	anchorAtStart: boolean;
}

const setBlockSelection = StateEffect.define<BlockSelection | null>();

export const blockSelectionField = StateField.define<BlockSelection | null>({
	create: () => null,
	update(value, tr) {
		for (const effect of tr.effects) if (effect.is(setBlockSelection)) return effect.value;
		if (!value) return null;
		const next = tr.docChanged ? { ...value, from: tr.changes.mapPos(value.from, -1), to: tr.changes.mapPos(value.to, 1) } : value;
		const selection = tr.newSelection.main;
		if (tr.newSelection.ranges.length !== 1 || selection.from !== next.from || selection.to !== next.to) return null;
		return next.to > next.from ? next : null;
	},
});

/** The lines of the selected blocks, if blocks are selected. */
export function selectedBlockLines(state: EditorState): LineRange | null {
	const value = state.field(blockSelectionField, false);
	if (!value) return null;
	return { start: state.doc.lineAt(value.from).number, end: state.doc.lineAt(value.to).number };
}

export function hasBlockSelection(state: EditorState): boolean {
	return Boolean(state.field(blockSelectionField, false));
}

/** Trims blank lines off both ends of a range of lines. Null when nothing but blank lines is left. */
function trimBlank(state: EditorState, range: LineRange): LineRange | null {
	let { start, end } = range;
	while (start <= end && isBlank(state.doc.line(start).text)) start++;
	while (end >= start && isBlank(state.doc.line(end).text)) end--;
	return start <= end ? { start, end } : null;
}

/** Selects the blocks on lines `range` (blank lines at the ends are left out). False when there are none. */
export function selectBlocks(view: EditorView, range: LineRange, anchorAtStart = true): boolean {
	const lines = trimBlank(view.state, range);
	if (!lines) return false;
	const from = view.state.doc.line(lines.start).from;
	const to = view.state.doc.line(lines.end).to;
	view.dispatch({
		effects: setBlockSelection.of({ from, to, anchorAtStart }),
		selection: EditorSelection.range(anchorAtStart ? from : to, anchorAtStart ? to : from),
		userEvent: "select",
	});
	return true;
}

/** Ends the block selection and puts the cursor at the end (or start) of what was selected. */
export function clearBlockSelection(view: EditorView, atStart = false): boolean {
	const value = view.state.field(blockSelectionField, false);
	if (!value) return false;
	view.dispatch({ effects: setBlockSelection.of(null), selection: EditorSelection.cursor(atStart ? value.from : value.to) });
	return true;
}

/** Each selected block, as a range of lines: a list item with its children, a whole callout, table or code block. */
export function blocksOf(state: EditorState, range: LineRange): LineRange[] {
	const blocks: LineRange[] = [];
	for (let line = range.start; line <= range.end; ) {
		const block = handleBlockAt(state.doc, line);
		if (!block) {
			line++;
			continue;
		}
		blocks.push({ start: block.start, end: Math.min(block.end, range.end) });
		line = block.end + 1;
	}
	return blocks;
}

/** One highlight per selected block, the width of the text column. */
const highlights = layer({
	above: false,
	class: "quire-block-selection-layer",
	update: (update) =>
		update.docChanged ||
		update.geometryChanged ||
		update.viewportChanged ||
		update.startState.field(blockSelectionField, false) !== update.state.field(blockSelectionField, false),
	markers(view): LayerMarker[] {
		const lines = selectedBlockLines(view.state);
		if (!lines) return [];
		const scroller = view.scrollDOM.getBoundingClientRect();
		const content = view.contentDOM.getBoundingClientRect();
		const baseLeft = scroller.left - view.scrollDOM.scrollLeft;
		const baseTop = scroller.top - view.scrollDOM.scrollTop;
		const left = content.left - baseLeft - 4;
		const width = content.width + 8;
		/** Padding of the line element at `pos`: themes space headings and paragraphs with it, and it should not be highlighted. */
		const padding = (pos: number, side: "paddingTop" | "paddingBottom"): number => {
			const { node } = view.domAtPos(pos);
			const el = (node instanceof HTMLElement ? node : node.parentElement)?.closest<HTMLElement>(".cm-line");
			return el ? parseFloat(getComputedStyle(el)[side]) || 0 : 0;
		};
		return blocksOf(view.state, lines).map((block) => {
			const first = view.state.doc.line(block.start).from;
			const last = view.state.doc.line(block.end).to;
			const top = view.lineBlockAt(first).top + view.documentTop - baseTop + padding(first, "paddingTop");
			const bottom = view.lineBlockAt(last).bottom + view.documentTop - baseTop - padding(last, "paddingBottom");
			return new RectangleMarker("quire-block-selected", left, top + 1, width, Math.max(0, bottom - top - 2));
		});
	},
});

export function blockSelectionState(): Extension {
	return [
		blockSelectionField,
		highlights,
		EditorView.editorAttributes.compute([blockSelectionField], (state): Record<string, string> =>
			state.field(blockSelectionField, false) ? { class: "quire-block-mode" } : {},
		),
	];
}
