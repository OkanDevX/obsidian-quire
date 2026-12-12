import { type App, Modal, setIcon, type TFile } from "obsidian";
import { COLORS, cssUrl, GRADIENTS, isImageFile, KEYS, linkValue, type Preset } from "./cover-source";
import type { PageHeader } from "./page-header";
import { pastedImage, renderDropZone, saveImage } from "./upload";

type Tab = "gallery" | "vault" | "upload" | "link";

const TABS: { id: Tab; name: string; icon: string }[] = [
	{ id: "gallery", name: "Gallery", icon: "palette" },
	{ id: "vault", name: "Vault", icon: "images" },
	{ id: "upload", name: "Upload", icon: "upload" },
	{ id: "link", name: "Link", icon: "link" },
];

const PAGE_SIZE = 48;

/** Picks a cover for a note: a built-in gradient or color, a vault image, an upload or a link. */
export class CoverPickerModal extends Modal {
	private tab: Tab = "gallery";
	private bodyEl!: HTMLElement;
	private tabButtons = new Map<Tab, HTMLElement>();

	constructor(
		app: App,
		private readonly header: PageHeader,
		private readonly file: TFile,
	) {
		super(app);
	}

	onOpen(): void {
		this.modalEl.addClass("quire-picker");
		this.titleEl.setText("Cover");

		const tabs = this.contentEl.createDiv({ cls: "quire-tabs" });
		for (const tab of TABS) {
			const button = tabs.createEl("button", { cls: "quire-tab" });
			setIcon(button.createSpan(), tab.icon);
			button.createSpan({ text: tab.name });
			button.addEventListener("click", () => this.show(tab.id));
			this.tabButtons.set(tab.id, button);
		}
		const hasCover = this.app.metadataCache.getFileCache(this.file)?.frontmatter?.[KEYS.cover] != null;
		if (hasCover) {
			const remove = tabs.createEl("button", { cls: "quire-tab quire-tab-remove", text: "Remove" });
			remove.addEventListener("click", () => {
				void this.header.removeCover(this.file);
				this.close();
			});
		}

		this.bodyEl = this.contentEl.createDiv({ cls: "quire-picker-body" });
		this.modalEl.addEventListener("paste", (e) => void this.onPaste(e));

		this.show(this.hasVaultImages() ? this.tab : "gallery");
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private show(tab: Tab): void {
		this.tab = tab;
		for (const [id, button] of this.tabButtons) button.toggleClass("is-active", id === tab);
		this.bodyEl.empty();
		if (tab === "gallery") this.renderGallery();
		else if (tab === "vault") this.renderVault();
		else if (tab === "upload") this.renderUpload();
		else this.renderLink();
	}

	private async choose(value: string): Promise<void> {
		await this.header.setProps(this.file, { [KEYS.cover]: value, [KEYS.y]: null });
		this.close();
	}

	// ---- Gallery ----------------------------------------------------------

	private renderGallery(): void {
		this.presetSection("Gradients", GRADIENTS);
		this.presetSection("Colors", COLORS);
	}

	private presetSection(title: string, presets: Preset[]): void {
		this.bodyEl.createDiv({ cls: "quire-section-title", text: title });
		const grid = this.bodyEl.createDiv({ cls: "quire-grid" });
		for (const preset of presets) {
			const tile = grid.createEl("button", { cls: "quire-tile", attr: { "aria-label": preset.name } });
			tile.createDiv({ cls: "quire-tile-swatch" }).style.background = preset.css;
			tile.createDiv({ cls: "quire-tile-name", text: preset.name });
			tile.addEventListener("click", () => void this.choose(`preset:${preset.id}`));
		}
	}

	// ---- Vault ------------------------------------------------------------

	private hasVaultImages(): boolean {
		return this.app.vault.getFiles().some(isImageFile);
	}

	private renderVault(): void {
		const images = this.app.vault
			.getFiles()
			.filter(isImageFile)
			.sort((a, b) => b.stat.mtime - a.stat.mtime);

		const search = this.bodyEl.createEl("input", {
			cls: "quire-search",
			attr: { type: "search", placeholder: `Search ${images.length} ${images.length === 1 ? "image" : "images"}…` },
		});
		const grid = this.bodyEl.createDiv({ cls: "quire-grid quire-grid-images" });
		const more = this.bodyEl.createEl("button", { cls: "quire-more", text: "Show more" });

		let shown = 0;
		let list = images;
		const renderPage = () => {
			for (const file of list.slice(shown, shown + PAGE_SIZE)) {
				const tile = grid.createEl("button", { cls: "quire-tile", attr: { "aria-label": file.path } });
				const thumb = tile.createDiv({ cls: "quire-tile-swatch" });
				thumb.createEl("img", {
					attr: { src: this.app.vault.getResourcePath(file), loading: "lazy", decoding: "async", alt: "" },
				});
				tile.createDiv({ cls: "quire-tile-name", text: file.basename });
				tile.addEventListener("click", () => void this.choose(linkValue(this.app, file, this.file.path)));
			}
			shown = Math.min(list.length, shown + PAGE_SIZE);
			more.toggle(shown < list.length);
		};
		const filter = () => {
			const q = search.value.trim().toLowerCase();
			list = q ? images.filter((f) => f.path.toLowerCase().includes(q)) : images;
			grid.empty();
			shown = 0;
			if (list.length === 0) {
				grid.createDiv({
					cls: "quire-empty",
					text: images.length ? "No images match." : "There are no images in this vault yet. Try Upload.",
				});
			}
			renderPage();
		};
		search.addEventListener("input", filter);
		more.addEventListener("click", renderPage);
		filter();
		window.setTimeout(() => search.focus(), 0);
	}

	// ---- Upload -----------------------------------------------------------

	private renderUpload(): void {
		renderDropZone(this.bodyEl, (f) => void this.upload(f));
	}

	private async onPaste(e: ClipboardEvent): Promise<void> {
		const f = pastedImage(e);
		if (!f) return;
		e.preventDefault();
		await this.upload(f);
	}

	private async upload(f: File): Promise<void> {
		const created = await saveImage(this.app, f, this.file.path, "Cover");
		if (created) await this.choose(linkValue(this.app, created, this.file.path));
	}

	// ---- Link -------------------------------------------------------------

	private renderLink(): void {
		const form = this.bodyEl.createEl("form", { cls: "quire-link" });
		const input = form.createEl("input", {
			attr: { type: "url", placeholder: "Paste an image link (https://…)", required: true },
		});
		form.createEl("button", { cls: "mod-cta", text: "Use link", attr: { type: "submit" } });
		const preview = this.bodyEl.createDiv({ cls: "quire-link-preview" });
		input.addEventListener("input", () => {
			const url = input.value.trim();
			preview.style.backgroundImage = /^https?:\/\//.test(url) ? cssUrl(url) : "";
		});
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const url = input.value.trim();
			if (url) void this.choose(url);
		});
		this.bodyEl.createDiv({
			cls: "quire-hint-text",
			text: "Web images need an internet connection to show. Upload the image instead to keep it in your vault.",
		});
		window.setTimeout(() => input.focus(), 0);
	}
}
