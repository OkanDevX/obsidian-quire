/**
 * Outline logic: what "zooming into" a block shows, the path back out of it,
 * what each Ctrl/Cmd+A selects, and where the cursor may sit on a list line.
 *
 * Plain functions of the document, without Obsidian, so the tests run in Node.
 */

import type { EditorState, Text } from "@codemirror/state";
import { blockAt, findFence, isBlank, isListLine, indentWidth, type LineRange, parseLine } from "./blocks";

/** Heading level of a line (1–6), or 0 when it is not a heading. Lines in code blocks are never headings. */
export function headingLevel(doc: Text, lineNo: number): number {
	const match = /^(#{1,6})[ \t]/.exec(doc.line(lineNo).text);
	if (!match || findFence(doc, lineNo)) return 0;
	return match[1].length;
}

/** A heading and everything under it, down to the next heading of the same or a higher level. */
function headingSection(doc: Text, lineNo: number, level: number): LineRange {
	let end = doc.lines;
	for (let n = lineNo + 1; n <= doc.lines; n++) {
		const l = headingLevel(doc, n);
		if (l > 0 && l <= level) {
			end = n - 1;
			break;
		}
	}
	// Blank lines before the next heading belong to neither.
	while (end > lineNo && isBlank(doc.line(end).text)) end--;
	return { start: lineNo, end };
}

/** The heading whose section contains `lineNo`, if any. */
function enclosingHeading(doc: Text, lineNo: number): number | null {
	for (let n = lineNo; n >= 1; n--) {
		if (headingLevel(doc, n) > 0) return n;
	}
	return null;
}

/**
 * The lines shown when zooming into the block at `lineNo`: a list item with
 * its nested items, or a heading with its section. On any other line, the
 * section of the heading above it. Null when there is nothing to zoom into.
 */
export function zoomRangeAt(doc: Text, lineNo: number): LineRange | null {
	const text = doc.line(lineNo).text;
	if (!findFence(doc, lineNo) && isListLine(text)) return blockAt(doc, lineNo);
	const level = headingLevel(doc, lineNo);
	if (level > 0) return headingSection(doc, lineNo, level);
	const heading = enclosingHeading(doc, lineNo);
	return heading === null ? null : headingSection(doc, heading, headingLevel(doc, heading));
}

export interface Crumb {
	/** Text of the block, without its Markdown markers. */
	title: string;
	/** Line to zoom into from the breadcrumb. */
	line: number;
}

/** A block's text without list, task, heading or quote markers, shortened for a breadcrumb. */
export function blockTitle(text: string): string {
	const title = parseLine(text).content.trim() || "Untitled";
	return title.length > 40 ? `${title.slice(0, 39)}…` : title;
}

/**
 * The blocks that contain the one at `lineNo`, outermost first: the headings
 * above it, then the list items it is nested in.
 */
export function ancestorsOf(doc: Text, lineNo: number): Crumb[] {
	const lists: Crumb[] = [];
	const own = doc.line(lineNo).text;
	if (isListLine(own)) {
		let width = indentWidth(own);
		for (let n = lineNo - 1; n >= 1 && width > 0; n--) {
			const text = doc.line(n).text;
			if (isBlank(text)) break;
			if (isListLine(text) && indentWidth(text) < width) {
				lists.unshift({ title: blockTitle(text), line: n });
				width = indentWidth(text);
			}
		}
	}
	const headings: Crumb[] = [];
	const top = lists.length > 0 ? lists[0].line : lineNo;
	let level = headingLevel(doc, lineNo) || 7;
	for (let n = top - 1; n >= 1 && level > 1; n--) {
		const l = headingLevel(doc, n);
		if (l > 0 && l < level) {
			headings.unshift({ title: blockTitle(doc.line(n).text), line: n });
			level = l;
		}
	}
	return [...headings, ...lists];
}

/** Where the text of a list or task line starts, after its indentation and marker. Null for other lines. */
export function listContentStart(text: string): number | null {
	if (!isListLine(text)) return null;
	const parsed = parseLine(text);
	return parsed.quote.length + parsed.indent.length + parsed.marker.length;
}

/**
 * Where a cursor that moved from `from` to `to` should go, so it never sits
 * between a list item's start and its text (before the bullet, or between
 * `- [ ]` and the text). Moving left from the text start goes to the end of
 * the previous line instead, as if the marker were one character.
 */
export function stickToListContent(doc: Text, from: number, to: number): number {
	const line = doc.lineAt(to);
	const start = listContentStart(line.text);
	if (start === null) return to;
	const contentFrom = line.from + start;
	if (to >= contentFrom) return to;
	const movingLeft = to < from && from === contentFrom;
	if (movingLeft && line.number > 1) return doc.line(line.number - 1).to;
	return contentFrom;
}

/**
 * What one more Ctrl/Cmd+A selects, Notion-style: the text of the current
 * line, then the whole block (a list item with its nested items), then
 * everything (null: let the editor select all).
 */
export function selectAllTarget(state: EditorState): { from: number; to: number } | null {
	const { selection, doc } = state;
	if (selection.ranges.length !== 1) return null;
	const range = selection.main;
	const line = doc.lineAt(range.head);
	if (range.from < line.from && range.to > line.to) return null;

	// The line's text, without its indentation, quote, list or heading marker.
	const parsed = parseLine(line.text);
	const contentFrom = line.from + parsed.quote.length + parsed.indent.length + parsed.marker.length;
	const covers = (from: number, to: number) => range.from <= from && range.to >= to;
	if (line.to > contentFrom && !covers(contentFrom, line.to)) return { from: contentFrom, to: line.to };

	if (findFence(doc, line.number) === null) {
		const block = blockAt(doc, line.number);
		const from = doc.line(block.start).from;
		const to = doc.line(block.end).to;
		if (block.end > block.start && !covers(from, to)) return { from, to };
	}
	return null;
}
