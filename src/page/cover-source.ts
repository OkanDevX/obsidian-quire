import { type App, getIcon, TFile } from "obsidian";

/** Frontmatter keys Quire reads and writes. */
export const KEYS = {
	cover: "banner",
	y: "banner_y",
	height: "banner_height",
	fade: "banner_fade",
	icon: "icon",
	iconColor: "icon_color",
} as const;

/** Colors for line icons. They follow the theme, so they suit light and dark mode. */
export const ICON_COLORS: { id: string; name: string; css: string }[] = [
	{ id: "default", name: "Default", css: "var(--text-normal)" },
	{ id: "gray", name: "Gray", css: "var(--text-muted)" },
	{ id: "red", name: "Red", css: "var(--color-red)" },
	{ id: "orange", name: "Orange", css: "var(--color-orange)" },
	{ id: "yellow", name: "Yellow", css: "var(--color-yellow)" },
	{ id: "green", name: "Green", css: "var(--color-green)" },
	{ id: "cyan", name: "Cyan", css: "var(--color-cyan)" },
	{ id: "blue", name: "Blue", css: "var(--color-blue)" },
	{ id: "purple", name: "Purple", css: "var(--color-purple)" },
	{ id: "pink", name: "Pink", css: "var(--color-pink)" },
];

/** The CSS color for an `icon_color` value: a color name above or a hex color. */
export function iconColorCss(raw: unknown): string | null {
	const value = normalize(raw).toLowerCase();
	if (!value || value === "default") return null;
	if (/^#[0-9a-f]{3,8}$/.test(value)) return value;
	return ICON_COLORS.find((c) => c.id === value)?.css ?? null;
}

export const LUCIDE_PREFIX = "lucide:";

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "bmp"];

export interface Preset {
	id: string;
	name: string;
	css: string;
}

/** Built-in covers that need no image: gradients and soft colors. */
export const GRADIENTS: Preset[] = [
	{ id: "sunrise", name: "Sunrise", css: "linear-gradient(135deg, #f6d365 0%, #fda085 100%)" },
	{ id: "peach", name: "Peach", css: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)" },
	{ id: "lagoon", name: "Lagoon", css: "linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)" },
	{ id: "aurora", name: "Aurora", css: "linear-gradient(120deg, #84fab0 0%, #8fd3f4 100%)" },
	{ id: "lavender", name: "Lavender", css: "linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)" },
	{ id: "dusk", name: "Dusk", css: "linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)" },
	{ id: "meadow", name: "Meadow", css: "linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)" },
	{ id: "ocean", name: "Ocean", css: "linear-gradient(135deg, #2193b0 0%, #6dd5ed 100%)" },
	{ id: "forest", name: "Forest", css: "linear-gradient(135deg, #134e5e 0%, #71b280 100%)" },
	{ id: "night", name: "Night", css: "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)" },
	{
		id: "pastel-mesh",
		name: "Pastel mesh",
		css: "radial-gradient(at 18% 28%, #ffd6a5 0, transparent 55%), radial-gradient(at 82% 18%, #caffbf 0, transparent 55%), radial-gradient(at 55% 88%, #a0c4ff 0, transparent 60%), #ffc6ff",
	},
	{
		id: "sunset-mesh",
		name: "Sunset mesh",
		css: "radial-gradient(at 12% 80%, #ff9a8b 0, transparent 55%), radial-gradient(at 88% 25%, #ffd194 0, transparent 55%), radial-gradient(at 50% 10%, #c471ed 0, transparent 50%), #f64f59",
	},
	{
		id: "ice-mesh",
		name: "Ice mesh",
		css: "radial-gradient(at 20% 20%, #e0f7fa 0, transparent 55%), radial-gradient(at 80% 70%, #b2ebf2 0, transparent 55%), radial-gradient(at 40% 90%, #d1c4e9 0, transparent 50%), #bbdefb",
	},
	{
		id: "rainbow",
		name: "Rainbow",
		css: "linear-gradient(120deg, #f9d976 0%, #f39f86 25%, #e86ed0 50%, #7f7fd5 75%, #86a8e7 100%)",
	},
];

export const COLORS: Preset[] = [
	{ id: "sand", name: "Sand", css: "#e8dfd0" },
	{ id: "clay", name: "Clay", css: "#e4c9b6" },
	{ id: "rose", name: "Rose", css: "#efc7cf" },
	{ id: "lilac", name: "Lilac", css: "#d8cdea" },
	{ id: "sky", name: "Sky", css: "#c6dcef" },
	{ id: "sage", name: "Sage", css: "#c9dccb" },
	{ id: "stone", name: "Stone", css: "#cfcfcb" },
	{ id: "graphite", name: "Graphite", css: "#3b3d42" },
];

const PRESETS = new Map([...GRADIENTS, ...COLORS].map((p) => [p.id, p]));

export type CoverSource =
	| { kind: "image"; url: string; file: TFile | null }
	| { kind: "fill"; css: string };

/**
 * Turns a frontmatter value into something to draw.
 *
 * Accepts `[[image.png]]`, `![[image.png]]`, a vault path, a web or data URL,
 * `preset:<id>`, a hex color or a CSS gradient.
 */
export function resolveCover(app: App, raw: unknown, sourcePath: string): CoverSource | null {
	const value = normalize(raw);
	if (!value) return null;

	if (value.startsWith("preset:")) {
		const preset = PRESETS.get(value.slice("preset:".length).trim());
		return preset ? { kind: "fill", css: preset.css } : null;
	}
	if (/^#[0-9a-f]{3,8}$/i.test(value) || /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(value)) {
		return { kind: "fill", css: value };
	}
	if (/^(https?:|data:image\/|app:|file:)/i.test(value)) {
		return { kind: "image", url: value, file: null };
	}

	const file = resolveVaultFile(app, value, sourcePath);
	if (!file) return null;
	return { kind: "image", url: app.vault.getResourcePath(file), file };
}

/** An emoji, a short piece of text, or an image to show as the page icon. */
export type IconSource =
	| { kind: "text"; text: string }
	| { kind: "image"; url: string }
	| { kind: "lucide"; id: string; color: string | null };

export function resolveIcon(app: App, raw: unknown, sourcePath: string, colorRaw?: unknown): IconSource | null {
	const value = normalize(raw);
	if (!value) return null;
	if (value.startsWith(LUCIDE_PREFIX)) {
		const id = `lucide-${value.slice(LUCIDE_PREFIX.length).trim()}`;
		return getIcon(id) ? { kind: "lucide", id, color: iconColorCss(colorRaw) } : null;
	}
	if (/^(https?:|data:image\/)/i.test(value)) return { kind: "image", url: value };
	if (value.startsWith("[[") || value.startsWith("![[") || /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(value)) {
		const file = resolveVaultFile(app, value, sourcePath);
		return file ? { kind: "image", url: app.vault.getResourcePath(file) } : null;
	}
	// Other plugins also use `icon` for icon names such as "LiBox"; only show
	// emoji and other pictographs so those names never appear as big text.
	if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value) && [...value].length <= 8) {
		return { kind: "text", text: value };
	}
	return null;
}

function resolveVaultFile(app: App, value: string, sourcePath: string): TFile | null {
	const linkpath = value
		.replace(/^!?\[\[/, "")
		.replace(/\]\]$/, "")
		.split("|")[0]
		.split("#")[0]
		.trim();
	if (!linkpath) return null;
	const byLink = app.metadataCache.getFirstLinkpathDest(linkpath, sourcePath);
	if (byLink) return byLink;
	const byPath = app.vault.getAbstractFileByPath(linkpath);
	return byPath instanceof TFile ? byPath : null;
}

/** Unquoted `[[x]]` in YAML parses as a nested list; turn it back into text. */
function normalize(raw: unknown): string {
	if (typeof raw === "string") return raw.trim();
	if (Array.isArray(raw) && raw.length === 1 && Array.isArray(raw[0]) && raw[0].length === 1) {
		return `[[${String(raw[0][0])}]]`;
	}
	return "";
}

export function readNumber(raw: unknown, min: number, max: number): number | null {
	const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
	if (!Number.isFinite(n)) return null;
	return Math.min(max, Math.max(min, n));
}

export function isImageFile(file: TFile): boolean {
	return IMAGE_EXTENSIONS.includes(file.extension.toLowerCase());
}

/** The value stored in frontmatter for a vault image: a wikilink, so renames keep working. */
export function linkValue(app: App, file: TFile, sourcePath: string): string {
	return `[[${app.metadataCache.fileToLinktext(file, sourcePath, false)}]]`;
}

export function cssUrl(url: string): string {
	return `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
}
