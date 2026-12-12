import { type App, getIconIds, Modal, Platform, setIcon } from "obsidian";
import { ICON_COLORS, iconColorCss, LUCIDE_PREFIX, linkValue } from "./cover-source";
import { EMOJI, type EmojiRow } from "./emoji-data";
import type { PageHeader } from "./page-header";
import { pastedImage, renderDropZone, saveImage } from "./upload";
import { type GridEntry, VirtualGrid } from "./virtual-grid";

type Tab = "emoji" | "icons" | "upload";

const TABS: { id: Tab; name: string; icon: string }[] = [
	{ id: "emoji", name: "Emoji", icon: "smile" },
	{ id: "icons", name: "Icons", icon: "shapes" },
	{ id: "upload", name: "Upload", icon: "upload" },
];

const GROUPS: { id: number; name: string; icon: string }[] = [
	{ id: 0, name: "Smileys & emotion", icon: "smile" },
	{ id: 1, name: "People & body", icon: "hand" },
	{ id: 3, name: "Animals & nature", icon: "leaf" },
	{ id: 4, name: "Food & drink", icon: "apple" },
	{ id: 5, name: "Travel & places", icon: "car" },
	{ id: 6, name: "Activities", icon: "trophy" },
	{ id: 7, name: "Objects", icon: "lightbulb" },
	{ id: 8, name: "Symbols", icon: "heart" },
	{ id: 9, name: "Flags", icon: "flag" },
];

/** The hand shown on the skin tone button, in each tone. */
const TONE_SAMPLE = EMOJI.find((e) => e[0] === "👋") as EmojiRow;

/**
 * Windows has no glyphs for country and region flags and shows them as two
 * letters, so leave them out there.
 */
const HIDDEN_ON_WINDOWS = /[\u{1F1E6}-\u{1F1FF}\u{E0061}-\u{E007A}]/u;
const EMOJI_LIST = Platform.isWin ? EMOJI.filter((e) => !HIDDEN_ON_WINDOWS.test(e[0])) : EMOJI;

interface EmojiCell {
	value: string;
	name: string;
}

/** What an icon is picked for: a note's page icon, a folder, any other file. */
export interface IconTarget {
	/** Path that uploads and image links are relative to. */
	sourcePath: string;
	/** The icon it has now, as stored (emoji, `lucide:<name>` or an image link). */
	current(): string | null;
	set(icon: string, color: string | null): Promise<void>;
	remove(): Promise<void>;
}

/** Picks an icon: any emoji, a line icon from Obsidian's icon set, or an image. */
export class IconPickerModal extends Modal {
	private bodyEl!: HTMLElement;
	private readonly tabButtons = new Map<Tab, HTMLElement>();
	/** The grid of the tab on show, dropped when the tab changes. */
	private grid: VirtualGrid<EmojiCell> | VirtualGrid<string> | null = null;

	constructor(
		app: App,
		private readonly header: PageHeader,
		private readonly target: IconTarget,
	) {
		super(app);
	}

	onOpen(): void {
		this.modalEl.addClass("quire-picker", "quire-icon-picker");
		this.titleEl.setText("Icon");

		const tabs = this.contentEl.createDiv({ cls: "quire-tabs" });
		for (const tab of TABS) {
			const button = tabs.createEl("button", { cls: "quire-tab" });
			setIcon(button.createSpan(), tab.icon);
			button.createSpan({ text: tab.name });
			button.addEventListener("click", () => this.show(tab.id));
			this.tabButtons.set(tab.id, button);
		}
		const current = this.target.current();
		if (current != null) {
			const remove = tabs.createEl("button", { cls: "quire-tab quire-tab-remove", text: "Remove" });
			remove.addEventListener("click", () => {
				void this.target.remove();
				this.close();
			});
		}

		this.bodyEl = this.contentEl.createDiv({ cls: "quire-picker-body quire-icon-body" });
		this.modalEl.addEventListener("paste", (e) => {
			const f = pastedImage(e);
			if (!f) return;
			e.preventDefault();
			void this.upload(f);
		});

		const startTab = typeof current === "string" && current.startsWith(LUCIDE_PREFIX) ? "icons" : "emoji";
		this.show(startTab);
	}

	onClose(): void {
		this.grid?.destroy();
		this.grid = null;
		this.contentEl.empty();
	}

	private show(tab: Tab): void {
		this.grid?.destroy();
		this.grid = null;
		for (const [id, button] of this.tabButtons) button.toggleClass("is-active", id === tab);
		this.bodyEl.empty();
		if (tab === "emoji") this.renderEmoji();
		else if (tab === "icons") this.renderIcons();
		else this.renderUpload();
	}

	private async choose(icon: string, color: string | null = null): Promise<void> {
		await this.target.set(icon, color);
		await this.header.rememberIcon(icon);
		this.close();
	}

	// ---- Emoji ------------------------------------------------------------

	private renderEmoji(): void {
		const bar = this.bodyEl.createDiv({ cls: "quire-icon-toolbar" });
		const search = bar.createEl("input", {
			cls: "quire-search",
			attr: { type: "search", placeholder: "Search emoji…" },
		});
		const toneButton = bar.createEl("button", { cls: "quire-tool-button", attr: { "aria-label": "Skin tone" } });
		const random = bar.createEl("button", { cls: "quire-tool-button", attr: { "aria-label": "Random" } });
		setIcon(random, "dices");

		const nav = this.bodyEl.createDiv({ cls: "quire-emoji-nav" });
		const scroll = this.bodyEl.createDiv({ cls: "quire-icon-scroll" });
		const tonePopover = this.bodyEl.createDiv({ cls: "quire-tone-popover" });
		tonePopover.hide();

		const empty = scroll.createDiv({ cls: "quire-empty", text: "No emoji match." });
		empty.hide();

		const tone = () => this.header.settings.skinTone;
		const glyph = (row: EmojiRow) => (tone() > 0 && row[4] ? row[4][tone() - 1] : row[0]);
		const cell = (row: EmojiRow): EmojiCell => ({ value: glyph(row), name: row[1] });

		const grid = new VirtualGrid<EmojiCell>(scroll, {
			minCell: 38,
			cellHeight: 38,
			gap: 2,
			headingHeight: 30,
			cellClass: "quire-emoji",
			renderCell: (item, el) => {
				el.setText(item.value);
				if (item.name) el.setAttr("aria-label", item.name);
			},
			onPick: (item) => void this.choose(item.value),
		});
		this.grid = grid;

		const allEntries = (): GridEntry<EmojiCell>[] => {
			const entries: GridEntry<EmojiCell>[] = [];
			const recent = this.header.settings.recentIcons.filter(isEmoji);
			if (recent.length) {
				entries.push({ heading: "Recent" });
				for (const value of recent) entries.push({ item: { value, name: "" } });
			}
			for (const group of GROUPS) {
				const rows = EMOJI_LIST.filter((e) => e[3] === group.id);
				if (!rows.length) continue;
				entries.push({ heading: group.name, id: String(group.id) });
				for (const row of rows) entries.push({ item: cell(row) });
			}
			return entries;
		};

		const searchEntries = (query: string): GridEntry<EmojiCell>[] => {
			const q = query.toLowerCase();
			const words = q.split(/\s+/).filter(Boolean);
			// Matches in the emoji's name come before matches in its keywords.
			const rank = (e: EmojiRow): number => {
				const name = e[1].toLowerCase();
				if (name === q) return 0;
				if (name.startsWith(q)) return 1;
				if (words.every((w) => name.includes(w))) return 2;
				const haystack = e[2].toLowerCase();
				return words.every((w) => haystack.includes(w)) ? 3 : -1;
			};
			return EMOJI_LIST.map((e) => [rank(e), e] as const)
				.filter(([r]) => r >= 0)
				.sort((a, b) => a[0] - b[0])
				.map(([, e]) => ({ item: cell(e) }));
		};

		const refresh = () => {
			toneButton.setText(glyph(TONE_SAMPLE));
			const q = search.value.trim();
			nav.toggleClass("is-hidden", !!q);
			const entries = q ? searchEntries(q) : allEntries();
			empty.toggle(entries.length === 0);
			grid.setEntries(entries);
		};

		for (const group of GROUPS) {
			const b = nav.createEl("button", { cls: "quire-nav-button", attr: { "aria-label": group.name } });
			setIcon(b, group.icon);
			b.addEventListener("click", () => grid.scrollToHeading(String(group.id)));
		}

		for (let t = 0; t <= 5; t++) {
			const sample = t === 0 ? TONE_SAMPLE[0] : (TONE_SAMPLE[4]?.[t - 1] ?? TONE_SAMPLE[0]);
			const b = tonePopover.createEl("button", { cls: "quire-emoji", text: sample });
			b.addEventListener("click", async () => {
				this.header.settings.skinTone = t;
				await this.header.save();
				tonePopover.hide();
				refresh();
			});
		}
		toneButton.addEventListener("click", () => tonePopover.toggle(!tonePopover.isShown()));
		random.addEventListener("click", () => {
			const row = EMOJI_LIST[Math.floor(Math.random() * EMOJI_LIST.length)];
			void this.choose(glyph(row));
		});
		search.addEventListener("input", refresh);
		search.addEventListener("keydown", (e) => {
			if (e.key !== "Enter") return;
			e.preventDefault();
			const first = grid.firstItem();
			if (first) void this.choose(first.value);
		});

		refresh();
		window.setTimeout(() => search.focus(), 0);
	}

	// ---- Line icons -------------------------------------------------------

	private renderIcons(): void {
		const all = getIconIds()
			.filter((id) => id.startsWith("lucide-"))
			.map((id) => id.slice("lucide-".length))
			.sort();

		const bar = this.bodyEl.createDiv({ cls: "quire-icon-toolbar" });
		const search = bar.createEl("input", {
			cls: "quire-search",
			attr: { type: "search", placeholder: `Search ${all.length} icons…` },
		});

		const colors = this.bodyEl.createDiv({ cls: "quire-color-row" });
		const scroll = this.bodyEl.createDiv({ cls: "quire-icon-scroll" });

		let color = this.header.settings.iconColor;
		const colorCss = () => iconColorCss(color) ?? "var(--text-normal)";
		const colorButtons = new Map<string, HTMLElement>();
		for (const c of ICON_COLORS) {
			const b = colors.createEl("button", { cls: "quire-color", attr: { "aria-label": c.name } });
			b.style.setProperty("--swatch", c.css);
			b.addEventListener("click", () => {
				color = c.id;
				this.header.settings.iconColor = color;
				void this.header.save();
				for (const [id, el] of colorButtons) el.toggleClass("is-active", id === color);
				scroll.style.setProperty("--quire-pick-color", colorCss());
			});
			colorButtons.set(c.id, b);
		}
		colorButtons.get(color)?.addClass("is-active");
		scroll.style.setProperty("--quire-pick-color", colorCss());

		const pick = (name: string) => void this.choose(`${LUCIDE_PREFIX}${name}`, color === "default" ? null : color);
		const empty = scroll.createDiv({ cls: "quire-empty", text: "No icons match." });
		empty.hide();
		const grid = new VirtualGrid<string>(scroll, {
			minCell: 40,
			cellHeight: 40,
			gap: 2,
			headingHeight: 30,
			cellClass: "quire-line-icon",
			renderCell: (name, el) => {
				el.setAttr("aria-label", name.replace(/-/g, " "));
				setIcon(el, `lucide-${name}`);
			},
			onPick: pick,
		});
		this.grid = grid;

		const render = () => {
			const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
			const list = words.length ? all.filter((n) => words.every((w) => n.includes(w))) : all;
			const entries: GridEntry<string>[] = [];
			if (!words.length) {
				const recent = this.header.settings.recentIcons
					.filter((v) => v.startsWith(LUCIDE_PREFIX))
					.map((v) => v.slice(LUCIDE_PREFIX.length))
					.filter((n) => all.includes(n));
				if (recent.length) {
					entries.push({ heading: "Recent" });
					for (const n of recent) entries.push({ item: n });
					entries.push({ heading: "All icons" });
				}
			}
			for (const n of list) entries.push({ item: n });
			empty.toggle(list.length === 0);
			grid.setEntries(entries);
		};

		search.addEventListener("input", render);
		search.addEventListener("keydown", (e) => {
			if (e.key !== "Enter") return;
			e.preventDefault();
			const first = grid.firstItem();
			if (first) pick(first);
		});
		render();
		window.setTimeout(() => search.focus(), 0);
	}

	// ---- Upload -----------------------------------------------------------

	private renderUpload(): void {
		renderDropZone(this.bodyEl, (f) => void this.upload(f));
		this.bodyEl.createDiv({ cls: "quire-hint-text", text: "Square images look best." });
	}

	private async upload(f: File): Promise<void> {
		const created = await saveImage(this.app, f, this.target.sourcePath, "Icon");
		if (created) await this.choose(linkValue(this.app, created, this.target.sourcePath));
	}
}

function isEmoji(value: string): boolean {
	return !value.startsWith(LUCIDE_PREFIX) && !value.includes("[[") && !/^https?:/.test(value);
}
