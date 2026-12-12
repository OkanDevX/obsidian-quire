/**
 * Copies icons set with Iconize (plugin id `obsidian-icon-folder`).
 *
 * Iconize keeps icons in its data.json by path, with names such as `LiBox`
 * for Lucide icons or the emoji itself. Lucide icons and emoji carry over;
 * icons from other icon packs (Font Awesome, Remix…) have no match in
 * Obsidian's own icon set and are counted as skipped. Notes are not changed:
 * their imported icons are kept by path, like folders', and a note's own
 * frontmatter icon still wins.
 */

import { type App, getIcon } from "obsidian";
import type { StoredIcon } from "../../core/data";
import { LUCIDE_PREFIX } from "../../page/cover-source";

export interface IconizeImport {
	icons: Record<string, StoredIcon>;
	skipped: number;
	/** Iconize's name-based rules, which have no counterpart here. */
	rules: number;
}

/**
 * Lucide names for an Iconize name without its `Li` prefix: `Heading1` →
 * `heading-1`, `Grid3x3` → `grid-3x3`, `ArrowDown01` → `arrow-down-01`, and
 * the same with every digit apart (`arrow-down-0-1`), since Lucide spells
 * numbers both ways.
 */
export function lucideCandidates(pascal: string): string[] {
	const name = pascal
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/(?<!\d)([a-zA-Z])(\d)/g, "$1-$2")
		.toLowerCase();
	const digitsApart = name.replace(/(\d)(?=\d)/g, "$1-");
	return digitsApart === name ? [name] : [name, digitsApart];
}

/** An Iconize icon name as Quire stores it, or null when it cannot be shown. */
export function convertIconizeName(name: string): string | null {
	if (/^Li[A-Z]/.test(name)) {
		const id = lucideCandidates(name.slice(2)).find((candidate) => getIcon(`lucide-${candidate}`));
		return id ? LUCIDE_PREFIX + id : null;
	}
	// Emoji are stored as they are.
	if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(name)) return name;
	return null;
}

export async function readIconize(app: App): Promise<IconizeImport | null> {
	const path = `${app.vault.configDir}/plugins/obsidian-icon-folder/data.json`;
	let data: Record<string, unknown>;
	try {
		if (!(await app.vault.adapter.exists(path))) return null;
		data = JSON.parse(await app.vault.adapter.read(path)) as Record<string, unknown>;
	} catch {
		return null;
	}
	const settings = (data.settings ?? {}) as { rules?: unknown[] };
	const result: IconizeImport = { icons: {}, skipped: 0, rules: Array.isArray(settings.rules) ? settings.rules.length : 0 };
	for (const [key, value] of Object.entries(data)) {
		if (key === "settings") continue;
		const name = typeof value === "string" ? value : (value as { iconName?: unknown } | null)?.iconName;
		const color = typeof value === "object" && value ? (value as { iconColor?: unknown }).iconColor : undefined;
		const icon = typeof name === "string" ? convertIconizeName(name) : null;
		if (!icon) {
			result.skipped++;
			continue;
		}
		result.icons[key] = { icon, color: typeof color === "string" && color ? color : null };
	}
	return result;
}
