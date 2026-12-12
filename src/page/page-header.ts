/**
 * The page header: the cover and the page icon above a note's title.
 *
 * The Covers and Page icons modules share it, since both draw into the same
 * place. It runs while at least one of them is on; each module only decides
 * whether its half shows.
 */

import { Component, MarkdownView, type TFile } from "obsidian";
import type QuirePlugin from "../main";
import { CoverPickerModal } from "./cover-picker";
import { KEYS } from "./cover-source";
import { CoverController } from "./cover-view";
import { type IconTarget, IconPickerModal } from "./icon-picker";
import type { PageSettings } from "./settings";

const HIDE_PROPERTIES_CLASS = "quire-hide-properties";

export class PageHeader extends Component {
	private readonly controllers = new Map<MarkdownView, CoverController>();

	constructor(private readonly plugin: QuirePlugin) {
		super();
	}

	get app() {
		return this.plugin.app;
	}

	get settings(): PageSettings {
		return this.plugin.data.page;
	}

	coversEnabled(): boolean {
		return this.plugin.isEnabled("covers");
	}

	iconsEnabled(): boolean {
		return this.plugin.isEnabled("page-icons");
	}

	onload(): void {
		this.applyBodyClasses();
		const { workspace, metadataCache } = this.app;
		workspace.onLayoutReady(() => this.refreshAll());
		this.registerEvent(workspace.on("layout-change", () => this.refreshAll()));
		this.registerEvent(workspace.on("file-open", () => this.refreshAll()));
		this.registerEvent(workspace.on("active-leaf-change", () => this.refreshAll()));
		this.registerEvent(workspace.on("css-change", () => this.forEach((c) => c.layout())));
		this.registerEvent(metadataCache.on("changed", (file) => this.forEach((c) => c.view.file === file && c.update())));
		// A renamed or deleted image changes what other notes' covers point to.
		this.registerEvent(metadataCache.on("resolved", () => this.forEach((c) => c.update())));
	}

	onunload(): void {
		this.forEach((c) => c.destroy());
		this.controllers.clear();
		document.body.removeClass(HIDE_PROPERTIES_CLASS);
	}

	/** Draws every header again, after a setting or a module changed. */
	refresh(): void {
		this.applyBodyClasses();
		this.forEach((c) => c.update());
	}

	/** Saves the settings without redrawing, for values only the pickers use. */
	async save(): Promise<void> {
		await this.plugin.saveData(this.plugin.data);
	}

	openCoverPicker(file: TFile): void {
		new CoverPickerModal(this.app, this, file).open();
	}

	openIconPicker(file: TFile): void {
		this.pickIcon({
			sourcePath: file.path,
			current: () => {
				const value: unknown = this.frontmatter(file)?.[KEYS.icon];
				return value == null ? null : String(value);
			},
			set: (icon, color) => this.setProps(file, { [KEYS.icon]: icon, [KEYS.iconColor]: color }),
			remove: () => this.removeIcon(file),
		});
	}

	/** Opens the icon picker for any target: a note, a folder, another file. */
	pickIcon(target: IconTarget): void {
		new IconPickerModal(this.app, this, target).open();
	}

	async removeCover(file: TFile): Promise<void> {
		await this.setProps(file, { [KEYS.cover]: null, [KEYS.y]: null, [KEYS.height]: null, [KEYS.fade]: null });
	}

	async removeIcon(file: TFile): Promise<void> {
		await this.setProps(file, { [KEYS.icon]: null, [KEYS.iconColor]: null });
	}

	/** Remembers an icon for the Recent row of the icon picker. */
	async rememberIcon(value: string): Promise<void> {
		this.settings.recentIcons = [value, ...this.settings.recentIcons.filter((v) => v !== value)].slice(0, 24);
		await this.save();
	}

	/** Sets frontmatter keys on a note; `null` removes the key. */
	async setProps(file: TFile, props: Record<string, string | number | null>): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			for (const [key, value] of Object.entries(props)) {
				if (value === null) delete fm[key];
				else fm[key] = value;
			}
		});
	}

	frontmatter(file: TFile): Record<string, unknown> | undefined {
		return this.app.metadataCache.getFileCache(file)?.frontmatter;
	}

	/** The cover of the active note, if it has an image cover that can be repositioned. */
	activeRepositionable(): CoverController | null {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const controller = view ? this.controllers.get(view) : undefined;
		return controller?.root.hasClass("has-cover") ? controller : null;
	}

	/** Creates controllers for new Markdown views, drops those of closed ones, and updates all. */
	private refreshAll(): void {
		const views = new Set<MarkdownView>();
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView) views.add(leaf.view);
		});
		for (const [view, controller] of this.controllers) {
			if (!views.has(view)) {
				controller.destroy();
				this.controllers.delete(view);
			}
		}
		for (const view of views) {
			let controller = this.controllers.get(view);
			if (!controller) {
				controller = new CoverController(this, view);
				this.controllers.set(view, controller);
			}
			controller.update();
		}
	}

	private forEach(fn: (c: CoverController) => void): void {
		for (const c of this.controllers.values()) fn(c);
	}

	private applyBodyClasses(): void {
		document.body.toggleClass(HIDE_PROPERTIES_CLASS, this.settings.hideProperties);
	}
}
