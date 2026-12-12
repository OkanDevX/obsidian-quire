/**
 * Zoom: show one block (a list item with its nested items, or a heading with
 * its section) and hide the rest of the note, with a breadcrumb back out.
 *
 * The zoom is editor state: a range that follows edits, block decorations
 * that hide the lines around it, and a filter that keeps the cursor inside.
 * Nothing is written to the note. Opening another note ends the zoom.
 */

import { EditorSelection, EditorState, type Extension, StateEffect, StateField, type Transaction } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { editorInfoField, setIcon } from "obsidian";
import { ancestorsOf, blockTitle, type Crumb, zoomRangeAt } from "../../editor/outline";

interface Zoom {
	from: number;
	to: number;
}

const setZoom = StateEffect.define<Zoom | null>();

/** The zoom after `tr`: set by an effect, or the previous one moved along with the edits. */
function nextZoom(value: Zoom | null, tr: Transaction): Zoom | null {
	for (const effect of tr.effects) if (effect.is(setZoom)) return effect.value;
	if (!value || !tr.docChanged) return value;
	const from = tr.changes.mapPos(value.from, -1);
	const to = tr.changes.mapPos(value.to, 1);
	// The whole block was deleted: nothing left to zoom into.
	return to > from ? { from, to } : null;
}

const zoomField = StateField.define<Zoom | null>({
	create: () => null,
	update: nextZoom,
});

class CrumbsWidget extends WidgetType {
	constructor(
		private readonly root: string,
		private readonly crumbs: Crumb[],
		private readonly current: string,
	) {
		super();
	}

	eq(other: CrumbsWidget): boolean {
		return JSON.stringify([other.root, other.crumbs, other.current]) === JSON.stringify([this.root, this.crumbs, this.current]);
	}

	/** Built from the classes of Obsidian's own view-header breadcrumbs, so themes style it the same. */
	toDOM(view: EditorView): HTMLElement {
		const el = createDiv({ cls: "quire-zoom-crumbs" });
		const link = (title: string, onClick: () => void, icon?: string) => {
			const crumb = el.createSpan({ cls: "view-header-breadcrumb quire-zoom-crumb" });
			if (icon) setIcon(crumb.createSpan({ cls: "quire-zoom-crumb-icon" }), icon);
			crumb.appendText(title);
			crumb.addEventListener("mousedown", (e) => e.preventDefault());
			crumb.addEventListener("click", (e) => {
				e.preventDefault();
				onClick();
			});
			el.createSpan({ cls: "view-header-breadcrumb-separator", text: "/" });
		};
		link(this.root, () => zoomOutFully(view), "zoom-out");
		for (const crumb of this.crumbs) link(crumb.title, () => zoomInAt(view, crumb.line));
		el.createSpan({ cls: "view-header-breadcrumb quire-zoom-current", text: this.current });
		return el;
	}

	ignoreEvent(): boolean {
		return true;
	}
}

function decorations(state: EditorState): DecorationSet {
	const zoom = state.field(zoomField, false);
	if (!zoom) return Decoration.none;
	const doc = state.doc;
	const first = doc.lineAt(zoom.from);
	const last = doc.lineAt(zoom.to);
	const root = state.field(editorInfoField, false)?.file?.basename ?? "Note";
	const ranges = [];
	if (first.number > 1) ranges.push(Decoration.replace({ block: true }).range(0, doc.line(first.number - 1).to));
	const crumbs = new CrumbsWidget(root, ancestorsOf(doc, first.number), blockTitle(first.text));
	ranges.push(Decoration.widget({ widget: crumbs, block: true, side: -1 }).range(first.from));
	if (last.number < doc.lines) ranges.push(Decoration.replace({ block: true }).range(doc.line(last.number + 1).from, doc.length));
	return Decoration.set(ranges, true);
}

/** Keeps the cursor and selections inside the zoomed block. */
const keepSelectionInside = EditorState.transactionFilter.of((tr) => {
	if (!tr.selection && !tr.effects.some((e) => e.is(setZoom))) return tr;
	const zoom = nextZoom(tr.startState.field(zoomField, false) ?? null, tr);
	if (!zoom) return tr;
	const selection = tr.newSelection;
	const clamp = (pos: number) => Math.min(Math.max(pos, zoom.from), zoom.to);
	if (selection.ranges.every((r) => r.from >= zoom.from && r.to <= zoom.to)) return tr;
	const clamped = EditorSelection.create(
		selection.ranges.map((r) => EditorSelection.range(clamp(r.anchor), clamp(r.head))),
		selection.mainIndex,
	);
	return [tr, { selection: clamped, sequential: true }];
});

export function zoomExtension(): Extension {
	return [zoomField, EditorView.decorations.compute([zoomField], decorations), keepSelectionInside];
}

/** Zooms into the block at `lineNo`. False when there is nothing to zoom into there. */
export function zoomInAt(view: EditorView, lineNo: number): boolean {
	const doc = view.state.doc;
	const range = zoomRangeAt(doc, lineNo);
	if (!range) return false;
	const from = doc.line(range.start).from;
	const to = doc.line(range.end).to;
	const head = view.state.selection.main.head;
	view.dispatch({
		effects: [setZoom.of({ from, to }), EditorView.scrollIntoView(from, { y: "start", yMargin: 80 })],
		selection: head >= from && head <= to ? undefined : EditorSelection.cursor(doc.line(range.start).to),
	});
	view.focus();
	return true;
}

/** Zooms into the block under the cursor. */
export function zoomIn(view: EditorView): boolean {
	return zoomInAt(view, view.state.doc.lineAt(view.state.selection.main.head).number);
}

/** One level out: to the block that contains the zoomed one, or the whole note. */
export function zoomOut(view: EditorView): boolean {
	const zoom = view.state.field(zoomField, false);
	if (!zoom) return false;
	const crumbs = ancestorsOf(view.state.doc, view.state.doc.lineAt(zoom.from).number);
	const parent = crumbs[crumbs.length - 1];
	if (parent && zoomInAt(view, parent.line)) return true;
	return zoomOutFully(view);
}

export function zoomOutFully(view: EditorView): boolean {
	if (!view.state.field(zoomField, false)) return false;
	const head = view.state.selection.main.head;
	view.dispatch({ effects: [setZoom.of(null), EditorView.scrollIntoView(head, { y: "center" })] });
	view.focus();
	return true;
}

export function isZoomed(view: EditorView): boolean {
	return Boolean(view.state.field(zoomField, false));
}
