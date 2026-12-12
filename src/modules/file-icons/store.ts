/**
 * Which icon a file or folder has.
 *
 * - A note's icon is the `icon` (and `icon_color`) in its frontmatter, the
 *   same one the page header shows, so it travels with the note.
 * - Folders and other files have no frontmatter; their icons are kept in
 *   Quire's settings by path, and follow renames.
 * - A note without an icon of its own takes the icon of the closest folder
 *   rule above it.
 */

import { type App, TAbstractFile, TFile, TFolder } from "obsidian";
import type { FolderRule, IconSettings, StoredIcon } from "../../core/data";
import { type IconSource, KEYS, resolveIcon } from "../../page/cover-source";

export class IconStore {
	constructor(
		private readonly app: App,
		private readonly settings: () => IconSettings,
		private readonly save: () => Promise<void>,
	) {}

	/** The icon to draw for a file or folder, if it has one. */
	iconOf(file: TAbstractFile): IconSource | null {
		if (file instanceof TFile && file.extension === "md") {
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
			const own = fm ? resolveIcon(this.app, fm[KEYS.icon], file.path, fm[KEYS.iconColor]) : null;
			if (own) return own;
		}
		const stored = this.settings().paths[file.path];
		if (stored) return resolveIcon(this.app, stored.icon, "", stored.color);
		if (file instanceof TFile && file.extension === "md") {
			const rule = this.ruleFor(file.path);
			if (rule) return resolveIcon(this.app, rule.icon, "", rule.color);
		}
		return null;
	}

	/** The stored value of a folder's or file's own icon (not a note's frontmatter). */
	stored(path: string): StoredIcon | null {
		return this.settings().paths[path] ?? null;
	}

	async setStored(path: string, icon: StoredIcon | null): Promise<void> {
		const paths = this.settings().paths;
		if (icon) paths[path] = icon;
		else delete paths[path];
		await this.save();
	}

	/** The rule of the deepest folder that contains `path`. */
	ruleFor(path: string): FolderRule | null {
		let best: FolderRule | null = null;
		for (const rule of this.settings().rules) {
			const folder = rule.folder.replace(/\/+$/, "");
			const inside = folder === "" || folder === "/" || path.startsWith(`${folder}/`);
			if (inside && (!best || folder.length > best.folder.length)) best = rule;
		}
		return best;
	}

	/** Moves stored icons and rules along when a file or folder is renamed or moved. */
	async renamed(file: TAbstractFile, oldPath: string): Promise<void> {
		const s = this.settings();
		const move = (path: string): string | null => {
			if (path === oldPath) return file.path;
			if (file instanceof TFolder && path.startsWith(`${oldPath}/`)) return file.path + path.slice(oldPath.length);
			return null;
		};
		let changed = false;
		for (const [path, icon] of Object.entries(s.paths)) {
			const next = move(path);
			if (next === null) continue;
			delete s.paths[path];
			s.paths[next] = icon;
			changed = true;
		}
		for (const rule of s.rules) {
			const next = move(rule.folder);
			if (next === null) continue;
			rule.folder = next;
			changed = true;
		}
		if (changed) await this.save();
	}

	/** Forgets the icons of a deleted file or folder. Rules stay, in case the folder comes back. */
	async deleted(file: TAbstractFile): Promise<void> {
		const s = this.settings();
		let changed = false;
		for (const path of Object.keys(s.paths)) {
			if (path === file.path || (file instanceof TFolder && path.startsWith(`${file.path}/`))) {
				delete s.paths[path];
				changed = true;
			}
		}
		if (changed) await this.save();
	}
}
