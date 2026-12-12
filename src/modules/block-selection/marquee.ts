/**
 * Selecting blocks with the mouse: press outside the text (in the margin
 * beside it, or in the empty space below the note) and drag, and a rectangle
 * selects every block it touches, as in Notion. Pressing inside the text still
 * selects text. A press in the margin that does not become a drag places the
 * cursor on the nearest line, as before.
 */

import type { Extension } from "@codemirror/state";
import { type EditorView, type PluginValue, ViewPlugin } from "@codemirror/view";
import { blocksInRange } from "../../editor/blocks";
import { isNoteEditor } from "../../editor/note-view";
import { clearBlockSelection, selectBlocks } from "./state";

/** Mouse movement that turns a press into a drag. */
const DRAG_THRESHOLD = 5;
/** Distance from the top or bottom of the pane at which dragging scrolls it. */
const SCROLL_EDGE = 40;

/** Places where a press must keep doing what it does: handles, the cover, the title, Properties, widgets. */
const LEAVE_ALONE =
	".quire-handles, .quire-page-header, .inline-title, .metadata-container, .cm-embed-block, .cm-callout, .cm-table-widget, button, a, input, textarea, select";

interface Marquee {
	startX: number;
	startY: number;
	/** Scroll position when the press started, so the rectangle stays put while the pane scrolls. */
	startScroll: number;
	lastX: number;
	lastY: number;
	active: boolean;
}

class MarqueeSelection implements PluginValue {
	private marquee: Marquee | null = null;
	private readonly box: HTMLElement;
	private scrollTimer = 0;

	constructor(private readonly view: EditorView) {
		this.box = view.scrollDOM.createDiv({ cls: "quire-marquee" });
		this.box.hide();
		view.scrollDOM.addEventListener("mousedown", this.onDown, true);
	}

	destroy(): void {
		this.stop();
		this.view.scrollDOM.removeEventListener("mousedown", this.onDown, true);
		this.box.remove();
	}

	private readonly onDown = (event: MouseEvent) => {
		if (event.button !== 0 || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.target as HTMLElement | null;
		if (!target || this.view.contentDOM.contains(target) || target.closest(LEAVE_ALONE)) return;
		if (!isNoteEditor(this.view)) return;
		// The margin of the note: take over the press, so the browser does not start a text selection.
		event.preventDefault();
		event.stopPropagation();
		this.marquee = {
			startX: event.clientX,
			startY: event.clientY,
			startScroll: this.view.scrollDOM.scrollTop,
			lastX: event.clientX,
			lastY: event.clientY,
			active: false,
		};
		const doc = this.view.dom.ownerDocument;
		doc.addEventListener("mousemove", this.onMove, true);
		doc.addEventListener("mouseup", this.onUp, true);
	};

	private readonly onMove = (event: MouseEvent) => {
		const marquee = this.marquee;
		if (!marquee) return;
		marquee.lastX = event.clientX;
		marquee.lastY = event.clientY;
		if (!marquee.active) {
			if (Math.hypot(event.clientX - marquee.startX, event.clientY - marquee.startY) < DRAG_THRESHOLD) return;
			marquee.active = true;
			this.view.dom.addClass("quire-marquee-active");
			this.box.show();
			this.scrollTimer = window.setInterval(() => this.autoScroll(), 30);
		}
		this.redraw();
	};

	private readonly onUp = (event: MouseEvent) => {
		const marquee = this.marquee;
		this.stop();
		if (!marquee) return;
		if (marquee.active) {
			// Keyboard actions on the selected blocks need the editor focused.
			this.view.focus();
			return;
		}
		// A plain click in the margin: put the cursor on the nearest line, as without Quire.
		const pos = this.view.posAtCoords({ x: event.clientX, y: event.clientY }, false);
		this.view.dispatch({ selection: { anchor: pos }, userEvent: "select.pointer" });
		this.view.focus();
	};

	private stop(): void {
		window.clearInterval(this.scrollTimer);
		const doc = this.view.dom.ownerDocument;
		doc.removeEventListener("mousemove", this.onMove, true);
		doc.removeEventListener("mouseup", this.onUp, true);
		this.marquee = null;
		this.box.hide();
		this.view.dom.removeClass("quire-marquee-active");
	}

	private autoScroll(): void {
		const marquee = this.marquee;
		if (!marquee?.active) return;
		const rect = this.view.scrollDOM.getBoundingClientRect();
		let delta = 0;
		if (marquee.lastY < rect.top + SCROLL_EDGE) delta = -14;
		else if (marquee.lastY > rect.bottom - SCROLL_EDGE) delta = 14;
		if (delta === 0) return;
		this.view.scrollDOM.scrollBy(0, delta);
		this.redraw();
	}

	/** Draws the rectangle and selects the blocks under it. */
	private redraw(): void {
		const marquee = this.marquee;
		if (!marquee) return;
		const view = this.view;
		const scroller = view.scrollDOM.getBoundingClientRect();
		const scrolled = view.scrollDOM.scrollTop - marquee.startScroll;
		const startY = marquee.startY - scrolled;
		const top = Math.min(startY, marquee.lastY);
		const bottom = Math.max(startY, marquee.lastY);
		const left = Math.min(marquee.startX, marquee.lastX);
		const right = Math.max(marquee.startX, marquee.lastX);

		// The rectangle, in the scroller's own coordinates so it scrolls with the note.
		this.box.style.left = `${left - scroller.left + view.scrollDOM.scrollLeft}px`;
		this.box.style.top = `${top - scroller.top + view.scrollDOM.scrollTop}px`;
		this.box.style.width = `${right - left}px`;
		this.box.style.height = `${bottom - top}px`;

		const content = view.contentDOM.getBoundingClientRect();
		const touchesText = right >= content.left && left <= content.right && bottom >= content.top && top <= content.bottom;
		if (!touchesText) {
			clearBlockSelection(view);
			return;
		}
		const docTop = view.documentTop;
		const first = view.lineBlockAtHeight(Math.max(0, top - docTop));
		const last = view.lineBlockAtHeight(Math.max(0, Math.min(bottom, content.bottom - 1) - docTop));
		const doc = view.state.doc;
		const range = blocksInRange(doc, doc.lineAt(first.from).number, doc.lineAt(last.to).number);
		selectBlocks(view, range, marquee.lastY >= startY);
	}
}

export function marqueeSelection(): Extension {
	return ViewPlugin.fromClass(MarqueeSelection);
}
