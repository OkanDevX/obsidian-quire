/**
 * Text and background colors.
 *
 * - Text color is stored as `<span style="color: var(--color-red)">…</span>`.
 *   It uses Obsidian's theme colors, so it fits light and dark themes.
 * - Background color uses Obsidian's own colored highlights (`==🔴text==`),
 *   available since Obsidian 1.15. On older versions the background colors
 *   are not offered. Live preview does not draw a highlight around HTML such
 *   as `<u>`, so there the background is a span with the same theme color.
 */

import type { EditorView } from "@codemirror/view";
import { EditorSelection } from "@codemirror/state";
import { editorInfoField, type Menu, type MenuItem } from "obsidian";
import type { LineRange } from "../../editor/blocks";
import {
	blockContentRanges,
	blockHasHtml,
	fixHighlightsInLines,
	hasBackgroundSpan,
	selectionTouchesHtml,
	setBackgroundSpan,
	setBlockBackgroundSpan,
	setBlockTextColor,
	setTextColor,
} from "../../editor/ops";

interface TextColor {
	name: string;
	/** Obsidian CSS variable, or null for the default color. */
	cssVar: string | null;
}

export const TEXT_COLORS: TextColor[] = [
	{ name: "Default", cssVar: null },
	{ name: "Gray", cssVar: "--text-muted" },
	{ name: "Red", cssVar: "--color-red" },
	{ name: "Orange", cssVar: "--color-orange" },
	{ name: "Yellow", cssVar: "--color-yellow" },
	{ name: "Green", cssVar: "--color-green" },
	{ name: "Cyan", cssVar: "--color-cyan" },
	{ name: "Blue", cssVar: "--color-blue" },
	{ name: "Purple", cssVar: "--color-purple" },
	{ name: "Pink", cssVar: "--color-pink" },
];

/** Obsidian's highlight colors, in its own order. */
export const BACKGROUND_COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];

interface HighlightEditor {
	toggleHighlight(color?: string): void;
	isSelectionHighlighted?(): boolean;
}

/** Obsidian's colored-highlight support for this editor, if it has it. */
function highlighter(view: EditorView): HighlightEditor | null {
	const editor = view.state.field(editorInfoField, false)?.editor as unknown as Partial<HighlightEditor> | undefined;
	return typeof editor?.toggleHighlight === "function" ? (editor as HighlightEditor) : null;
}

export function supportsBackgroundColors(view: EditorView): boolean {
	return highlighter(view) !== null;
}

/** A color picked from the menu: a text color, or a background. */
export type ColorChoice =
	| { kind: "text"; cssVar: string | null }
	/** `null` removes the background; `"default"` is Obsidian's plain `==highlight==`. */
	| { kind: "background"; color: string | null };

/** Where the menu reads and stores the last color used. */
export interface ColorMemory {
	last(): ColorChoice | null;
	remember(choice: ColorChoice): void;
}

interface ColorTarget {
	text(cssVar: string | null): void;
	/** Sets the background to a highlight color, or removes it when `color` is null. */
	background(editor: HighlightEditor, color: string | null): void;
}

/** Removes Obsidian's highlight from the selection, if it has one. */
function removeHighlight(editor: HighlightEditor): void {
	// Toggling without a color removes the highlight, whatever its color.
	if (editor.isSelectionHighlighted?.() ?? true) editor.toggleHighlight();
}

/** Gives the selection Obsidian's highlight in `color`, or its plain highlight for `"default"`. */
function setHighlight(editor: HighlightEditor, color: string): void {
	if (color !== "default") return editor.toggleHighlight(color);
	// Toggling without a color would remove a colored highlight, so remove it first.
	if (editor.isSelectionHighlighted?.()) editor.toggleHighlight();
	editor.toggleHighlight();
}

/** Lines the selection covers. */
function selectedLines(view: EditorView): { from: number; to: number } {
	const { doc, selection } = view.state;
	return { from: doc.lineAt(selection.main.from).number, to: doc.lineAt(selection.main.to).number };
}

function selectionTarget(view: EditorView): ColorTarget {
	return {
		text: (cssVar) => setTextColor(view, cssVar),
		background: (editor, color) => {
			// Repair highlights Obsidian cannot show first, so the new color replaces them.
			const selected = selectedLines(view);
			fixHighlightsInLines(view, selected.from, selected.to);
			// Obsidian's highlight does not show around or inside HTML such as <u>, so use a span there.
			if (hasBackgroundSpan(view.state) || selectionTouchesHtml(view.state)) {
				setBackgroundSpan(view, color);
				if (color === null && editor.isSelectionHighlighted?.()) editor.toggleHighlight();
				return;
			}
			if (color === null) return removeHighlight(editor);
			setHighlight(editor, color);
			const lines = selectedLines(view);
			fixHighlightsInLines(view, lines.from, lines.to);
		},
	};
}

function blockTarget(view: EditorView, block: LineRange): ColorTarget {
	const select = () => {
		const current = blockContentRanges(view.state.doc, block);
		if (current.length === 0) return;
		view.dispatch({ selection: EditorSelection.range(current[0].from, current[current.length - 1].to) });
	};
	return {
		text: (cssVar) => setBlockTextColor(view, block, cssVar),
		background: (editor, color) => {
			fixHighlightsInLines(view, block.start, block.end);
			// Lines with HTML (underline, text color) get a span; the others Obsidian's highlight.
			if (blockHasHtml(view.state.doc, block)) {
				setBlockBackgroundSpan(view, block, color);
				if (color === null) {
					select();
					if (editor.isSelectionHighlighted?.()) editor.toggleHighlight();
				}
				return;
			}
			select();
			if (color === null) return removeHighlight(editor);
			setHighlight(editor, color);
			fixHighlightsInLines(view, block.start, block.end);
		},
	};
}

function apply(view: EditorView, target: ColorTarget, choice: ColorChoice): boolean {
	if (choice.kind === "text") {
		target.text(choice.cssVar);
		return true;
	}
	const editor = highlighter(view);
	if (!editor) return false;
	target.background(editor, choice.color);
	return true;
}

/** Applies a color to the selected text, as the menu would. */
export function applySelectionColor(view: EditorView, choice: ColorChoice): boolean {
	return apply(view, selectionTarget(view), choice);
}

/** Color items for the selected text. */
export function addSelectionColorItems(menu: Menu, view: EditorView, memory?: ColorMemory): void {
	addColorItems(menu, view, selectionTarget(view), memory);
}

/** Color items for a whole block. */
export function addBlockColorItems(menu: Menu, view: EditorView, block: LineRange, memory?: ColorMemory): void {
	if (blockContentRanges(view.state.doc, block).length === 0) return;
	addColorItems(menu, view, blockTarget(view, block), memory);
}

/** Choices that only remove a color are not worth repeating, so they are not remembered. */
function isRemoval(choice: ColorChoice): boolean {
	return choice.kind === "text" ? choice.cssVar === null : choice.color === null;
}

function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Menu title, icon and icon tint of a choice. */
function describe(choice: ColorChoice): { title: string; icon: string; tint: string | null } {
	if (choice.kind === "text") {
		const color = TEXT_COLORS.find((c) => c.cssVar === choice.cssVar);
		return { title: `${color?.name ?? "Default"} text`, icon: "baseline", tint: choice.cssVar ? `var(${choice.cssVar})` : null };
	}
	if (choice.color === null) return { title: "No background", icon: "eraser", tint: null };
	if (choice.color === "default") return { title: "Highlight", icon: "highlighter", tint: null };
	return { title: `${capitalize(choice.color)} background`, icon: "highlighter", tint: `var(--color-${choice.color})` };
}

function addColorItems(menu: Menu, view: EditorView, target: ColorTarget, memory?: ColorMemory): void {
	const editor = highlighter(view);
	const pick = (choice: ColorChoice) => {
		apply(view, target, choice);
		if (memory && !isRemoval(choice)) memory.remember(choice);
		view.focus();
	};
	const addChoice = (choice: ColorChoice, title?: string) =>
		menu.addItem((item) => {
			const look = describe(choice);
			item.setTitle(title ?? look.title)
				.setIcon(look.icon)
				.onClick(() => pick(choice));
			tintIcon(item, look.tint);
		});

	const last = memory?.last();
	if (last && (last.kind === "text" || editor)) {
		addLabel(menu, "Last used");
		addChoice(last);
		menu.addSeparator();
	}

	addLabel(menu, "Text color");
	for (const color of TEXT_COLORS) addChoice({ kind: "text", cssVar: color.cssVar }, color.name);

	if (!editor) return;
	menu.addSeparator();
	addLabel(menu, "Background");
	addChoice({ kind: "background", color: null });
	addChoice({ kind: "background", color: "default" });
	for (const color of BACKGROUND_COLORS) addChoice({ kind: "background", color }, capitalize(color));
}

/** Colors a menu item's icon. Menu items do not expose their icon element in Obsidian's types. */
function tintIcon(item: MenuItem, color: string | null): void {
	const iconEl = (item as unknown as { iconEl?: HTMLElement }).iconEl;
	if (iconEl && color) iconEl.style.color = color;
}

/** A non-clickable section title. `setIsLabel` is not in Obsidian's types, so fall back to a disabled item. */
function addLabel(menu: Menu, title: string): void {
	menu.addItem((item) => {
		item.setTitle(title);
		const setIsLabel = (item as unknown as { setIsLabel?: (isLabel: boolean) => unknown }).setIsLabel;
		if (typeof setIsLabel === "function") setIsLabel.call(item, true);
		else item.setDisabled(true);
	});
}
