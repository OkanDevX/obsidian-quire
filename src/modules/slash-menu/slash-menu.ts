/**
 * The slash menu: type `/` (or click `+` next to a block) to insert anything a
 * note can hold, or change the current block.
 *
 * It is Obsidian's own editor suggest, drawn with Obsidian's suggestion
 * classes, so it looks like the link and tag suggestions and follows the
 * theme. With nothing typed yet it lists every item under category headings;
 * typing filters the list and ranks the best matches first.
 */

import {
	type Editor,
	type EditorPosition,
	EditorSuggest,
	type EditorSuggestContext,
	type EditorSuggestTriggerInfo,
	setIcon,
	type TFile,
} from "obsidian";
import { findFence } from "../../editor/blocks";
import { getEditorView } from "../../editor/editor-view";
import { isTableCell } from "../../editor/note-view";
import type QuirePlugin from "../../main";
import { buildInsertItems, INSERT_CATEGORIES, type InsertItem } from "./items";

/** `/` at the start of a line or after a space or bracket, then up to 24 non-space characters. */
const TRIGGER_RE = /(?:^|[\s([{])\/([^\s/]{0,24})$/;

export class SlashMenu extends EditorSuggest<InsertItem> {
	private readonly items: InsertItem[];
	/** Items that start a category in the current list, which get a heading above them. */
	private groupStarts = new Set<InsertItem>();

	constructor(private readonly plugin: QuirePlugin) {
		super(plugin.app);
		this.limit = 200;
		this.items = buildInsertItems();
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to insert" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
		if (!this.plugin.isEnabled("slash-menu")) return null;
		const before = editor.getLine(cursor.line).slice(0, cursor.ch);
		const match = TRIGGER_RE.exec(before);
		if (!match) return null;

		if (inFrontmatter(editor, cursor.line)) return null;
		const view = getEditorView(editor);
		if (view && findFence(view.state.doc, cursor.line + 1)) return null;

		const query = match[1];
		return {
			start: { line: cursor.line, ch: cursor.ch - query.length - 1 },
			end: cursor,
			query,
		};
	}

	getSuggestions(context: EditorSuggestContext): InsertItem[] {
		const env = { app: this.app, isEnabled: (id: Parameters<QuirePlugin["isEnabled"]>[0]) => this.plugin.isEnabled(id) };
		const items = [...this.items, ...this.plugin.pinnedSlashItems()];
		// A table cell holds one line of inline Markdown: no headings, lists or blocks there.
		const view = getEditorView(context.editor);
		const inCell = view !== null && isTableCell(view);
		const available = items.filter((item) => (item.available?.(env) ?? true) && (!inCell || item.inline || item.category === "custom"));
		const query = context.query.toLowerCase();
		if (!query) {
			const list = INSERT_CATEGORIES.flatMap((c) => available.filter((item) => item.category === c.id && !item.searchOnly));
			this.groupStarts = new Set(list.filter((item, i) => i === 0 || list[i - 1].category !== item.category));
			return list;
		}
		this.groupStarts = new Set();
		return rank(available, query);
	}

	renderSuggestion(item: InsertItem, el: HTMLElement): void {
		el.addClass("mod-complex", "quire-insert-item");
		setIcon(el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" }), item.icon);
		el.createDiv({ cls: "suggestion-content" }).createDiv({ cls: "suggestion-title", text: item.name });
		if (item.hint) el.createDiv({ cls: "suggestion-aux" }).createEl("kbd", { cls: "suggestion-hotkey", text: item.hint });
		if (this.groupStarts.has(item)) this.addHeading(el, item);
	}

	selectSuggestion(item: InsertItem, _evt: MouseEvent | KeyboardEvent): void {
		const context = this.context;
		if (!context) return;
		const { editor, start, end, file } = context;
		editor.replaceRange("", start, end);
		editor.setCursor(start);
		this.close();
		const view = getEditorView(editor);
		if (!view) return;
		item.run({
			app: this.app,
			view,
			file,
			options: this.plugin.opsOptions(),
			dateFormat: this.plugin.data.slashMenu.dateFormat || "YYYY-MM-DD",
			insertButton: () => this.plugin.buttons()?.openBuilder(view),
		});
	}

	/**
	 * Puts a category heading above the item. The heading sits between the
	 * items, outside them, so it is never selected and keyboard navigation
	 * skips it.
	 */
	private addHeading(el: HTMLElement, item: InsertItem): void {
		const name = INSERT_CATEGORIES.find((c) => c.id === item.category)?.name ?? "";
		const place = () => {
			const parent = el.parentElement;
			if (!parent) return false;
			const heading = createDiv({ cls: "quire-insert-heading", text: name });
			parent.insertBefore(heading, el);
			return true;
		};
		// Obsidian adds the item to the list before or right after rendering it.
		if (!place()) window.setTimeout(place, 0);
	}
}

/** Items that match `query`, best first: exact word, then a word of the name, then an alias, then anywhere. */
function rank(items: InsertItem[], query: string): InsertItem[] {
	const scored: { item: InsertItem; score: number; index: number }[] = [];
	items.forEach((item, index) => {
		const name = item.name.toLowerCase();
		const words = [name, item.id, ...item.aliases.map((a) => a.toLowerCase())];
		let score = -1;
		if (words.some((w) => w === query)) score = 4;
		else if (name.startsWith(query) || name.split(/\s+/).some((w) => w.startsWith(query))) score = 3;
		else if (words.some((w) => w.startsWith(query))) score = 2;
		else if (words.some((w) => w.includes(query))) score = 0;
		// Callout variants only lead when the query names them.
		if (score >= 0 && item.searchOnly && score < 2) score = -1;
		if (score >= 0) scored.push({ item, score, index });
	});
	return scored.sort((a, b) => b.score - a.score || a.index - b.index).map((s) => s.item);
}

function inFrontmatter(editor: Editor, line: number): boolean {
	if (editor.getLine(0) !== "---") return false;
	for (let n = 1; n < editor.lineCount(); n++) {
		if (editor.getLine(n) === "---") return line <= n;
	}
	return true;
}
