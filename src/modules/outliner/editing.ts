import { EditorSelection, EditorState, type Extension, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { selectAllTarget, stickToListContent } from "../../editor/outline";
import { zoomIn, zoomInAt, zoomOut } from "./zoom";

/** Ctrl/Cmd+A selects the line's text, then the block, then everything. */
export function smartSelectAll(): Extension {
	return Prec.high(
		keymap.of([
			{
				key: "Mod-a",
				run: (view) => {
					const target = selectAllTarget(view.state);
					if (!target) return false;
					view.dispatch({ selection: EditorSelection.range(target.from, target.to), userEvent: "select" });
					return true;
				},
			},
		]),
	);
}

/** Keeps the cursor after a list item's bullet or checkbox, where the text starts. */
export function stickyListCursor(): Extension {
	return EditorState.transactionFilter.of((tr) => {
		if (tr.docChanged || !tr.selection || !tr.isUserEvent("select")) return tr;
		const selection = tr.newSelection;
		if (selection.ranges.length !== 1 || !selection.main.empty) return tr;
		const from = tr.startState.selection.main.head;
		const to = selection.main.head;
		const next = stickToListContent(tr.newDoc, from, to);
		return next === to ? tr : [tr, { selection: EditorSelection.cursor(next), sequential: true }];
	});
}

export function zoomKeys(): Extension {
	return Prec.high(
		keymap.of([
			{ key: "Mod-.", run: zoomIn, preventDefault: true },
			{ key: "Mod-Shift-.", run: zoomOut, preventDefault: true },
		]),
	);
}

/** A click on a list bullet zooms into that item. */
export function bulletClickZooms(): Extension {
	return EditorView.domEventHandlers({
		mousedown(event, view) {
			if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
			const bullet = (event.target as HTMLElement | null)?.closest(".list-bullet");
			if (!bullet || !view.contentDOM.contains(bullet)) return false;
			const line = view.state.doc.lineAt(view.posAtDOM(bullet)).number;
			if (!zoomInAt(view, line)) return false;
			event.preventDefault();
			return true;
		},
	});
}
