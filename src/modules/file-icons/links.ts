/**
 * Icons in front of internal links, like page icons on Notion's mentions:
 * in Live Preview as a CodeMirror widget, in Reading view by a post-processor.
 */

import { syntaxTree } from "@codemirror/language";
import { type Extension, RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate, WidgetType } from "@codemirror/view";
import { type App, editorInfoField, editorLivePreviewField, getLinkpath, type MarkdownPostProcessor, type TAbstractFile } from "obsidian";
import type { IconSource } from "../../page/cover-source";
import { createIconEl, iconKey } from "./render";

export const LINK_CLASS = "quire-link-icon";

/** Sent to open editors when icons changed, so their link icons are drawn again. */
export const iconsChanged = StateEffect.define<null>();

/** `[[target]]`, `[[target#heading]]`, `[[target|alias]]`; embeds (`![[`) are left alone. */
const LINK_RE = /(!?)\[\[([^[\]|#^\n]*)([#^][^[\]|\n]*)?(\|[^[\]\n]*)?\]\]/g;

class IconWidget extends WidgetType {
	constructor(private readonly source: IconSource) {
		super();
	}

	eq(other: IconWidget): boolean {
		return iconKey(other.source) === iconKey(this.source);
	}

	toDOM(): HTMLElement {
		return createIconEl(this.source, LINK_CLASS);
	}

	ignoreEvent(): boolean {
		return false;
	}
}

export interface LinkIconHost {
	app: App;
	enabled(): boolean;
	iconOf(file: TAbstractFile): IconSource | null;
}

export function linkIconsExtension(host: LinkIconHost): Extension {
	return ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = this.build(view);
			}

			update(update: ViewUpdate): void {
				const forced = update.transactions.some((tr) => tr.effects.some((e) => e.is(iconsChanged)));
				const modeChanged = update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false);
				if (update.docChanged || update.viewportChanged || update.selectionSet || forced || modeChanged) {
					this.decorations = this.build(update.view);
				}
			}

			build(view: EditorView): DecorationSet {
				const builder = new RangeSetBuilder<Decoration>();
				if (!host.enabled() || !view.state.field(editorLivePreviewField, false)) return builder.finish();
				const sourcePath = view.state.field(editorInfoField, false)?.file?.path ?? "";
				const tree = syntaxTree(view.state);
				const cursor = view.state.selection.main;
				for (const { from, to } of view.visibleRanges) {
					const text = view.state.doc.sliceString(from, to);
					for (const match of text.matchAll(LINK_RE)) {
						if (match[1] === "!" || !match[2]) continue;
						const start = from + (match.index ?? 0);
						const end = start + match[0].length;
						// Leave links alone while the cursor is in them, where their Markdown shows.
						if (cursor.from <= end && cursor.to >= start) continue;
						const node = tree.resolveInner(start + 2, 1);
						if (!/internal-link/.test(node.name)) continue;
						const file = host.app.metadataCache.getFirstLinkpathDest(match[2], sourcePath);
						const source = file ? host.iconOf(file) : null;
						if (!source) continue;
						// The visible text starts after `|` for an alias, after `[[` otherwise.
						const at = match[4] ? end - 2 - match[4].length + 1 : start + 2;
						builder.add(at, at, Decoration.widget({ widget: new IconWidget(source), side: -1 }));
					}
				}
				return builder.finish();
			}
		},
		{ decorations: (v) => v.decorations },
	);
}

export function linkIconsPostProcessor(host: LinkIconHost): MarkdownPostProcessor {
	return (el, ctx) => {
		if (!host.enabled()) return;
		for (const a of Array.from(el.querySelectorAll<HTMLAnchorElement>("a.internal-link"))) {
			if (a.querySelector(`.${LINK_CLASS}`)) continue;
			const href = a.dataset.href ?? a.getAttribute("href") ?? "";
			const file = host.app.metadataCache.getFirstLinkpathDest(getLinkpath(href), ctx.sourcePath);
			const source = file ? host.iconOf(file) : null;
			if (source) a.prepend(createIconEl(source, LINK_CLASS));
		}
	};
}
