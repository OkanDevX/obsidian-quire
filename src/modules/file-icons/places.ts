/**
 * Draws icons in the file explorer and in tab headers.
 *
 * Obsidian does not declare the file explorer's items or the tab header
 * elements in its type definitions, so they are read defensively; if a later
 * version changes them, the icons simply do not show.
 */

import type { App, TAbstractFile, WorkspaceLeaf } from "obsidian";
import type { IconSource } from "../../page/cover-source";
import { createIconEl, iconKey } from "./render";

interface ExplorerItem {
	file?: TAbstractFile;
	selfEl?: HTMLElement;
	innerEl?: HTMLElement;
}

interface ExplorerView {
	fileItems?: Record<string, ExplorerItem>;
}

interface LeafWithTab {
	tabHeaderInnerTitleEl?: HTMLElement;
	view: { file?: TAbstractFile | null };
}

/** Puts `source` (or nothing) in front of `before`, replacing a previous Quire icon there. */
function place(parent: HTMLElement, before: HTMLElement, source: IconSource | null, cls: string): void {
	const existing = parent.querySelector<HTMLElement>(`:scope > .${cls}`);
	if (!source) {
		existing?.remove();
		return;
	}
	if (existing?.dataset.quireIcon === iconKey(source) && existing.nextElementSibling === before) return;
	existing?.remove();
	parent.insertBefore(createIconEl(source, cls), before);
}

export const EXPLORER_CLASS = "quire-explorer-icon";
export const TAB_CLASS = "quire-tab-icon";

export function drawExplorerIcons(app: App, iconOf: (file: TAbstractFile) => IconSource | null, only?: Set<string>): void {
	for (const leaf of app.workspace.getLeavesOfType("file-explorer")) {
		const items = (leaf.view as unknown as ExplorerView).fileItems ?? {};
		for (const [path, item] of Object.entries(items)) {
			if (only && !only.has(path)) continue;
			if (!item.file || !item.selfEl || !item.innerEl || item.innerEl.parentElement !== item.selfEl) continue;
			place(item.selfEl, item.innerEl, iconOf(item.file), EXPLORER_CLASS);
		}
	}
}

export function drawTabIcons(app: App, iconOf: (file: TAbstractFile) => IconSource | null): void {
	app.workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
		const tab = leaf as unknown as LeafWithTab;
		const title = tab.tabHeaderInnerTitleEl;
		const parent = title?.parentElement;
		if (!title || !parent) return;
		const file = tab.view.file;
		place(parent, title, file ? iconOf(file) : null, TAB_CLASS);
	});
}

/** Removes every icon Quire drew in the explorer and the tabs. */
export function clearPlaces(): void {
	for (const el of Array.from(document.querySelectorAll(`.${EXPLORER_CLASS}, .${TAB_CLASS}`))) el.remove();
}
