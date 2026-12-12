import { type MarkdownView, Notice, setIcon, setTooltip, type TFile } from "obsidian";
import { type CoverSource, cssUrl, type IconSource, KEYS, readNumber, resolveCover, resolveIcon } from "./cover-source";
import type { PageHeader } from "./page-header";
import type { FadeCurve } from "./settings";

/** What one note asks for, after defaults are applied. */
interface NoteCover {
	source: CoverSource | null;
	icon: IconSource | null;
	/** Vertical focus of the image, 0 (top) to 100 (bottom). */
	y: number;
	height: number;
	/** Fade size in percent, 0 = no fade. */
	fade: number;
}

interface Bleed {
	left: number;
	top: number;
	width: number;
	gutterLeft: number;
	gutterRight: number;
}

const INSET_MARGIN = 8;

/**
 * Draws the cover and icon of one Markdown view and keeps them in place.
 *
 * The cover is placed at the top of the note's own content (before the inline
 * title), so it scrolls with the note. It is then stretched with relative
 * positioning to the full width of the scroll area, whatever the readable line
 * width, the theme's margins or the pane size.
 */
export class CoverController {
	readonly root: HTMLElement;
	private readonly coverEl: HTMLElement;
	private readonly imageEl: HTMLElement;
	private readonly controlsEl: HTMLElement;
	private readonly repositionControlsEl: HTMLElement;
	private readonly repositionButton: HTMLElement;
	private readonly headerEl: HTMLElement;
	private readonly iconEl: HTMLElement;
	private readonly addEl: HTMLElement;
	private readonly addIconButton: HTMLElement;
	private readonly addCoverButton: HTMLElement;

	private state: NoteCover | null = null;
	private renderKey = "";
	private filePath: string | null = null;
	private bleed: Bleed | null = null;
	/** Values shown while the Adjust panel is being dragged, before they are saved. */
	private draft: { height?: number; fade?: number } = {};
	private adjustEl: HTMLElement | null = null;
	private reposition: { y: number; cleanup: () => void } | null = null;

	private readonly resizeObserver = new ResizeObserver(() => this.layout());
	private readonly mutationObserver = new MutationObserver(() => this.scheduleUpdate());
	private observedTarget: HTMLElement | null = null;
	private frame = 0;

	constructor(
		private readonly header: PageHeader,
		readonly view: MarkdownView,
	) {
		this.root = createDiv({ cls: "quire-page-header" });
		// Keep clicks on the cover away from the editor underneath.
		this.root.addEventListener("mousedown", (e) => e.stopPropagation());

		this.coverEl = this.root.createDiv({ cls: "quire-cover" });
		this.imageEl = this.coverEl.createDiv({ cls: "quire-image" });
		this.coverEl.createDiv({ cls: "quire-hint", text: "Drag the image to reposition" });

		this.controlsEl = this.coverEl.createDiv({ cls: "quire-controls" });
		this.button(this.controlsEl, "image", "Change cover", () => this.withFile((f) => this.header.openCoverPicker(f)));
		this.repositionButton = this.button(this.controlsEl, "move-vertical", "Reposition", () => this.startReposition());
		this.button(this.controlsEl, "sliders-horizontal", "Adjust", () => this.toggleAdjust());
		this.button(this.controlsEl, "trash-2", "", () => this.withFile((f) => void this.header.removeCover(f)), "Remove cover");

		this.repositionControlsEl = this.coverEl.createDiv({ cls: "quire-controls quire-reposition-controls" });
		this.button(this.repositionControlsEl, "check", "Save position", () => void this.endReposition(true));
		this.button(this.repositionControlsEl, "x", "Cancel", () => void this.endReposition(false));

		this.headerEl = this.root.createDiv({ cls: "quire-header" });
		this.iconEl = this.headerEl.createDiv({ cls: "quire-icon" });
		setTooltip(this.iconEl, "Change icon");
		this.iconEl.addEventListener("click", () => this.withFile((f) => this.header.openIconPicker(f)));

		this.addEl = this.headerEl.createDiv({ cls: "quire-add" });
		this.addIconButton = this.button(this.addEl, "smile-plus", "Add icon", () => this.withFile((f) => this.header.openIconPicker(f)));
		this.addCoverButton = this.button(this.addEl, "image-plus", "Add cover", () => this.withFile((f) => this.header.openCoverPicker(f)));
	}

	destroy(): void {
		cancelAnimationFrame(this.frame);
		this.cancelReposition();
		this.closeAdjust();
		this.resizeObserver.disconnect();
		this.mutationObserver.disconnect();
		this.root.remove();
	}

	scheduleUpdate(): void {
		cancelAnimationFrame(this.frame);
		this.frame = requestAnimationFrame(() => this.update());
	}

	/** Reads the note's frontmatter and shows, moves or hides the cover. */
	update(): void {
		const file = this.view.file;
		if (file?.path !== this.filePath) {
			this.filePath = file?.path ?? null;
			this.cancelReposition();
			this.closeAdjust();
			this.draft = {};
		}

		const target = file ? this.target() : null;
		const cover = file && target ? this.read(file) : null;
		const canAdd = this.header.settings.showAddButtons && (this.header.coversEnabled() || this.header.iconsEnabled());
		const visible = cover && (cover.source || cover.icon || canAdd);
		if (!target || !cover || !visible) {
			this.unmount();
			return;
		}

		this.state = cover;
		this.render();
		if (this.root.parentElement !== target || target.firstElementChild !== this.root) {
			target.prepend(this.root);
		}
		this.observe(target);
		this.layout();
	}

	/** Where the cover goes in the current mode, or null if it should not show. */
	private target(): HTMLElement | null {
		const s = this.header.settings;
		const content = this.view.contentEl;
		if (this.view.getMode() === "preview") {
			if (!s.showInReading) return null;
			const sizer = content.querySelector<HTMLElement>(".markdown-reading-view .markdown-preview-sizer");
			return sizer?.querySelector<HTMLElement>(":scope > .mod-header") ?? sizer ?? null;
		}
		const source = content.querySelector<HTMLElement>(".markdown-source-view");
		if (!source) return null;
		const livePreview = source.classList.contains("is-live-preview");
		if (livePreview ? !s.showInLivePreview : !s.showInSource) return null;
		return source.querySelector<HTMLElement>(".cm-sizer");
	}

	private read(file: TFile): NoteCover {
		const s = this.header.settings;
		const fm = this.header.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
		const height = readNumber(fm[KEYS.height], 60, 1000) ?? s.height;
		const fade = readNumber(fm[KEYS.fade], 0, 100) ?? s.fadeSize;
		// Drop draft values once the saved value has caught up with them.
		if (this.draft.height === height) delete this.draft.height;
		if (this.draft.fade === fade) delete this.draft.fade;
		return {
			source: this.header.coversEnabled() ? resolveCover(this.header.app, fm[KEYS.cover], file.path) : null,
			icon: this.header.iconsEnabled() ? resolveIcon(this.header.app, fm[KEYS.icon], file.path, fm[KEYS.iconColor]) : null,
			y: readNumber(fm[KEYS.y], 0, 100) ?? 50,
			height,
			fade,
		};
	}

	private render(): void {
		const state = this.state;
		if (!state) return;
		const s = this.header.settings;
		const { source, icon } = state;
		const height = this.draft.height ?? state.height;
		const fade = this.draft.fade ?? state.fade;

		// Metadata events fire often; skip the DOM work when nothing changed.
		const sourceKey = source?.kind === "image" ? source.url : source?.css;
		const enabled = [this.header.coversEnabled(), this.header.iconsEnabled()];
		const key = JSON.stringify([sourceKey, icon, state.y, height, fade, s, enabled, this.reposition?.y]);
		if (key === this.renderKey && this.root.isConnected) return;
		this.renderKey = key;

		this.root.toggleClass("has-cover", !!source);
		this.root.toggleClass("has-icon", !!icon);
		this.root.toggleClass("is-empty", !source && !icon);
		this.root.toggleClass("is-inset", s.style === "inset");
		this.root.toggleClass("has-add-buttons", s.showAddButtons);
		this.root.style.setProperty("--quire-height", `${height}px`);
		this.root.style.setProperty("--quire-icon-size", `${s.iconSize}px`);

		if (source?.kind === "image") {
			this.imageEl.style.background = "";
			this.imageEl.style.backgroundImage = cssUrl(source.url);
			this.imageEl.style.backgroundPosition = `50% ${this.reposition?.y ?? state.y}%`;
		} else if (source?.kind === "fill") {
			this.imageEl.style.backgroundImage = "";
			this.imageEl.style.background = source.css;
		}
		this.repositionButton.toggle(source?.kind === "image");

		const mask = fadeMask(fade, s.fadeStrength, s.fadeCurve);
		this.imageEl.style.setProperty("mask-image", mask);
		this.imageEl.style.setProperty("-webkit-mask-image", mask);

		this.iconEl.empty();
		if (icon?.kind === "text") this.iconEl.setText(icon.text);
		else if (icon?.kind === "image") this.iconEl.createEl("img", { attr: { src: icon.url, alt: "" } });
		else if (icon?.kind === "lucide") {
			const svg = this.iconEl.createSpan({ cls: "quire-icon-svg" });
			setIcon(svg, icon.id);
			if (icon.color) svg.style.color = icon.color;
		}

		this.addIconButton.toggle(!icon && this.header.iconsEnabled());
		this.addCoverButton.toggle(!source && this.header.coversEnabled());
	}

	/** Stretches the cover to the full width of the scroll area. */
	layout(): void {
		const root = this.root;
		const parent = root.parentElement;
		const scroller = root.closest<HTMLElement>(".cm-scroller, .markdown-preview-view");
		if (!parent || !scroller) return;

		let bleed: Bleed | null = null;
		if (this.state?.source) {
			const margin = this.header.settings.style === "inset" ? INSET_MARGIN : 0;
			const sr = scroller.getBoundingClientRect();
			const pr = parent.getBoundingClientRect();
			const ps = getComputedStyle(parent);
			const viewLeft = sr.left + scroller.clientLeft;
			const viewTop = sr.top + scroller.clientTop;
			const viewWidth = scroller.clientWidth;
			const colLeft = pr.left + parent.clientLeft + parseFloat(ps.paddingLeft);
			const colRight = colLeft + parent.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
			const colTop = pr.top + parent.clientTop + parseFloat(ps.paddingTop) + scroller.scrollTop;
			bleed = {
				left: Math.round(viewLeft - colLeft + margin),
				top: Math.round(viewTop - colTop + margin),
				width: Math.floor(viewWidth - 2 * margin),
				gutterLeft: Math.max(0, Math.round(colLeft - viewLeft - margin)),
				gutterRight: Math.max(0, Math.round(viewLeft + viewWidth - colRight - margin)),
			};
		}

		if (sameBleed(bleed, this.bleed)) return;
		this.bleed = bleed;
		root.style.left = bleed ? `${bleed.left}px` : "";
		root.style.top = bleed ? `${bleed.top}px` : "";
		root.style.marginBottom = bleed ? `${bleed.top}px` : "";
		root.style.width = bleed ? `${bleed.width}px` : "";
		root.style.setProperty("--quire-gutter-left", `${bleed?.gutterLeft ?? 0}px`);
		root.style.setProperty("--quire-gutter-right", `${bleed?.gutterRight ?? 0}px`);
		this.requestEditorMeasure();
	}

	private observe(target: HTMLElement): void {
		if (this.observedTarget === target) return;
		this.observedTarget = target;
		this.mutationObserver.disconnect();
		this.resizeObserver.disconnect();
		// Watch the target and its parent, so the cover comes back if the view
		// rebuilds its header.
		this.mutationObserver.observe(target, { childList: true });
		if (target.parentElement) this.mutationObserver.observe(target.parentElement, { childList: true });
		const scroller = target.closest<HTMLElement>(".cm-scroller, .markdown-preview-view");
		if (scroller) this.resizeObserver.observe(scroller);
		this.resizeObserver.observe(target);
	}

	private unmount(): void {
		this.state = null;
		this.bleed = null;
		this.observedTarget = null;
		this.mutationObserver.disconnect();
		this.resizeObserver.disconnect();
		this.cancelReposition();
		this.closeAdjust();
		if (this.root.isConnected) {
			this.root.remove();
			this.requestEditorMeasure();
		}
	}

	private requestEditorMeasure(): void {
		const cm = (this.view.editor as unknown as { cm?: { requestMeasure(): void } } | undefined)?.cm;
		cm?.requestMeasure();
	}

	// ---- Reposition -------------------------------------------------------

	startReposition(): void {
		const state = this.state;
		if (state?.source?.kind !== "image" || this.reposition) return;
		this.closeAdjust();
		const { url } = state.source;
		const img = new Image();
		img.src = url;

		let startY = 0;
		let startPos = state.y;
		let dragging = false;
		const repo = { y: state.y, cleanup: () => {} };

		const overflow = (): number => {
			const w = this.coverEl.clientWidth;
			const h = this.coverEl.clientHeight;
			if (!img.naturalWidth || !img.naturalHeight) return h;
			const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
			return img.naturalHeight * scale - h;
		};
		const onDown = (e: PointerEvent) => {
			if (e.button !== 0) return;
			if (overflow() < 1) {
				new Notice("This image already fits the cover, so there is nothing to reposition.");
				return;
			}
			e.preventDefault();
			dragging = true;
			startY = e.clientY;
			startPos = repo.y;
			this.imageEl.setPointerCapture(e.pointerId);
			this.root.addClass("is-dragging");
		};
		const onMove = (e: PointerEvent) => {
			if (!dragging) return;
			const next = startPos - ((e.clientY - startY) / overflow()) * 100;
			repo.y = Math.round(Math.min(100, Math.max(0, next)) * 10) / 10;
			this.imageEl.style.backgroundPosition = `50% ${repo.y}%`;
		};
		const onUp = (e: PointerEvent) => {
			if (!dragging) return;
			dragging = false;
			this.imageEl.releasePointerCapture(e.pointerId);
			this.root.removeClass("is-dragging");
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") void this.endReposition(false);
			if (e.key === "Enter") void this.endReposition(true);
		};

		this.imageEl.addEventListener("pointerdown", onDown);
		this.imageEl.addEventListener("pointermove", onMove);
		this.imageEl.addEventListener("pointerup", onUp);
		this.imageEl.addEventListener("pointercancel", onUp);
		activeDocument.addEventListener("keydown", onKey, true);
		repo.cleanup = () => {
			this.imageEl.removeEventListener("pointerdown", onDown);
			this.imageEl.removeEventListener("pointermove", onMove);
			this.imageEl.removeEventListener("pointerup", onUp);
			this.imageEl.removeEventListener("pointercancel", onUp);
			activeDocument.removeEventListener("keydown", onKey, true);
			this.root.removeClass("is-repositioning", "is-dragging");
		};
		this.reposition = repo;
		this.root.addClass("is-repositioning");
	}

	private async endReposition(save: boolean): Promise<void> {
		const repo = this.reposition;
		if (!repo) return;
		const y = Math.round(repo.y);
		this.cancelReposition();
		const file = this.view.file;
		if (save && file && this.state) {
			this.state.y = y;
			this.render();
			await this.header.setProps(file, { [KEYS.y]: y === 50 ? null : y });
		} else {
			this.render();
		}
	}

	private cancelReposition(): void {
		this.reposition?.cleanup();
		this.reposition = null;
	}

	// ---- Adjust panel -----------------------------------------------------

	private toggleAdjust(): void {
		if (this.adjustEl) this.closeAdjust();
		else this.openAdjust();
	}

	private openAdjust(): void {
		const state = this.state;
		const file = this.view.file;
		if (!state || !file) return;
		const s = this.header.settings;
		const panel = this.coverEl.createDiv({ cls: "quire-adjust" });
		this.adjustEl = panel;
		this.root.addClass("is-adjusting");

		const save = (key: string, value: number, fallback: number) =>
			void this.header.setProps(file, { [key]: value === fallback ? null : value });

		this.adjustSlider(panel, "Height", 120, 600, 10, state.height, "px", (v, done) => {
			this.draft.height = v;
			this.render();
			this.layout();
			if (done) save(KEYS.height, v, s.height);
		});
		this.adjustSlider(panel, "Fade", 0, 100, 5, state.fade, "%", (v, done) => {
			this.draft.fade = v;
			this.render();
			if (done) save(KEYS.fade, v, s.fadeSize);
		});

		const footer = panel.createDiv({ cls: "quire-adjust-footer" });
		const reset = footer.createEl("button", { text: "Use defaults" });
		reset.addEventListener("click", () => {
			this.draft = {};
			this.closeAdjust();
			void this.header.setProps(file, { [KEYS.height]: null, [KEYS.fade]: null });
		});
		footer.createSpan({ cls: "quire-adjust-note", text: "Saved to this note" });

		const onOutside = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!panel.contains(t) && !this.controlsEl.contains(t)) this.closeAdjust();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") this.closeAdjust();
		};
		activeDocument.addEventListener("pointerdown", onOutside, true);
		activeDocument.addEventListener("keydown", onKey, true);
		this.closeAdjustCleanup = () => {
			activeDocument.removeEventListener("pointerdown", onOutside, true);
			activeDocument.removeEventListener("keydown", onKey, true);
		};
	}

	private closeAdjustCleanup: (() => void) | null = null;

	private closeAdjust(): void {
		this.closeAdjustCleanup?.();
		this.closeAdjustCleanup = null;
		this.adjustEl?.remove();
		this.adjustEl = null;
		this.root.removeClass("is-adjusting");
	}

	private adjustSlider(
		parent: HTMLElement,
		name: string,
		min: number,
		max: number,
		step: number,
		value: number,
		unit: string,
		onChange: (value: number, done: boolean) => void,
	): void {
		const row = parent.createDiv({ cls: "quire-adjust-row" });
		const head = row.createDiv({ cls: "quire-adjust-head" });
		head.createSpan({ text: name });
		const label = head.createSpan({ cls: "quire-adjust-value", text: `${value}${unit}` });
		const input = row.createEl("input", {
			cls: "slider",
			attr: { type: "range", min, max, step, value },
		});
		input.addEventListener("input", () => {
			label.setText(`${input.value}${unit}`);
			onChange(Number(input.value), false);
		});
		input.addEventListener("change", () => onChange(Number(input.value), true));
	}

	// ---- Helpers ----------------------------------------------------------

	private button(parent: HTMLElement, icon: string, text: string, onClick: () => void, tooltip?: string): HTMLElement {
		const button = parent.createEl("button", { cls: "quire-button" });
		setIcon(button.createSpan({ cls: "quire-button-icon" }), icon);
		if (text) button.createSpan({ text });
		if (tooltip) {
			setTooltip(button, tooltip);
			button.setAttribute("aria-label", tooltip);
		}
		button.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			onClick();
		});
		return button;
	}

	private withFile(fn: (file: TFile) => void): void {
		const file = this.view.file;
		if (file) fn(file);
	}
}

/** A CSS mask that fades the bottom of the cover into the page behind it. */
export function fadeMask(size: number, strength: number, curve: FadeCurve): string {
	if (size <= 0 || strength <= 0) return "none";
	const start = 100 - size;
	const end = 1 - strength / 100;
	if (curve === "linear") {
		return `linear-gradient(to bottom, #000 ${start}%, rgba(0, 0, 0, ${end}) 100%)`;
	}
	const stops: string[] = [];
	const steps = 12;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const eased = t * t * (3 - 2 * t);
		const alpha = 1 - (1 - end) * eased;
		stops.push(`rgba(0, 0, 0, ${alpha.toFixed(3)}) ${(start + size * t).toFixed(2)}%`);
	}
	return `linear-gradient(to bottom, ${stops.join(", ")})`;
}

function sameBleed(a: Bleed | null, b: Bleed | null): boolean {
	if (!a || !b) return a === b;
	return (
		a.left === b.left &&
		a.top === b.top &&
		a.width === b.width &&
		a.gutterLeft === b.gutterLeft &&
		a.gutterRight === b.gutterRight
	);
}
