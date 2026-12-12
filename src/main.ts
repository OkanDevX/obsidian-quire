import type { Extension } from "@codemirror/state";
import { Platform, Plugin } from "obsidian";
import { type ModuleId, type QuireData, withDefaults } from "./core/data";
import { importOldSettings } from "./core/import";
import type { QuireModule } from "./core/module";
import { QuireSettingTab } from "./core/settings-tab";
import type { ShortcutGroup } from "./editor/keymap";
import type { ColorMemory } from "./modules/colors/colors";
import type { OpsOptions } from "./editor/ops";
import { BlockActionsModule } from "./modules/block-actions";
import { BlockHandlesModule } from "./modules/block-handles";
import { ColorsModule } from "./modules/colors";
import { CoversModule } from "./modules/covers";
import { FormattingModule } from "./modules/formatting";
import { FileIconsModule } from "./modules/file-icons";
import { BlockSelectionModule } from "./modules/block-selection";
import { OutlinerModule } from "./modules/outliner";
import { ButtonsModule, BUTTON_LANGUAGE } from "./modules/buttons";
import { ColumnsModule } from "./modules/columns";
import { CustomCommandsModule } from "./modules/custom-commands";
import { PageIconsModule } from "./modules/page-icons";
import type { InsertItem } from "./modules/slash-menu/items";
import { SelectionToolbarModule } from "./modules/selection-toolbar";
import { SlashMenuModule } from "./modules/slash-menu";
import { SlashMenu } from "./modules/slash-menu/slash-menu";
import { PageHeader } from "./page/page-header";

export default class QuirePlugin extends Plugin {
	data!: QuireData;
	modules: QuireModule[] = [];
	pageHeader!: PageHeader;
	settingTab!: QuireSettingTab;

	/** Editor extensions, registered once and filled again whenever a module or setting changes. */
	private readonly editorExtensions: Extension[] = [];
	private readonly loaded = new Set<QuireModule | PageHeader>();

	async onload(): Promise<void> {
		this.data = withDefaults((await this.loadData()) as Partial<QuireData> | null);
		if (!this.data.imported) {
			// First run: carry over the settings of Blockwise and Canopy, if they were used.
			await importOldSettings(this.app, this.data);
			this.data.imported = true;
			await this.saveData(this.data);
		}

		this.pageHeader = new PageHeader(this);
		this.modules = [
			new SlashMenuModule(this),
			new BlockHandlesModule(this),
			new BlockActionsModule(this),
			new BlockSelectionModule(this),
			new OutlinerModule(this),
			new FormattingModule(this),
			new SelectionToolbarModule(this),
			new ColorsModule(this),
			new CoversModule(this),
			new PageIconsModule(this),
			new ColumnsModule(this),
			new ButtonsModule(this),
			new FileIconsModule(this),
			new CustomCommandsModule(this),
		];

		this.registerEditorExtension(this.editorExtensions);
		this.registerEditorSuggest(new SlashMenu(this));
		// Obsidian cannot unregister a code block, so it is registered once; the module draws plain code while it is off.
		this.registerMarkdownCodeBlockProcessor(BUTTON_LANGUAGE, (source, el, ctx) => {
			const buttons = this.modules.find((m): m is ButtonsModule => m instanceof ButtonsModule);
			buttons?.render(source, el, ctx);
		});
		this.settingTab = new QuireSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);
		this.applyModules();
	}

	/** The Buttons module while it is on. */
	buttons(): ButtonsModule | null {
		return this.isEnabled("buttons") ? (this.modules.find((m): m is ButtonsModule => m instanceof ButtonsModule) ?? null) : null;
	}

	private pinnedCommands(): CustomCommandsModule | null {
		if (!this.isEnabled("custom-commands")) return null;
		return this.modules.find((m): m is CustomCommandsModule => m instanceof CustomCommandsModule) ?? null;
	}

	/** Commands pinned to the slash menu. */
	pinnedSlashItems(): InsertItem[] {
		return this.pinnedCommands()?.slashItems() ?? [];
	}

	/** Commands pinned to the selection toolbar. */
	pinnedToolbarButtons(): { name: string; icon: string; run: () => void }[] {
		return this.pinnedCommands()?.toolbarButtons() ?? [];
	}

	/** Whether a module is on. Desktop-only modules are always off on mobile. */
	isEnabled(id: ModuleId): boolean {
		const module = this.modules.find((m) => m.id === id);
		if (!module || (module.desktopOnly && Platform.isMobile)) return false;
		return this.data.modules[id] !== false;
	}

	async setModuleEnabled(id: ModuleId, enabled: boolean): Promise<void> {
		this.data.modules[id] = enabled;
		await this.saveData(this.data);
		this.applyModules();
	}

	/** Saves the settings and applies them to open notes. */
	async saveSettings(): Promise<void> {
		await this.saveData(this.data);
		this.refreshEditors();
		if (this.loaded.has(this.pageHeader)) this.pageHeader.refresh();
		for (const module of this.modules) if (this.loaded.has(module)) module.onSettingsChanged();
	}

	/** Copies the settings of Blockwise and Canopy again, on request. */
	async importOldSettings(): Promise<string[]> {
		const found = await importOldSettings(this.app, this.data);
		await this.saveData(this.data);
		this.applyModules();
		return found;
	}

	/** The last color picked in a color menu, kept across restarts. */
	readonly colorMemory: ColorMemory = {
		last: () => this.data.colors.lastUsed,
		remember: (choice) => {
			this.data.colors.lastUsed = choice;
			void this.saveData(this.data);
		},
	};

	opsOptions(): OpsOptions {
		return { calloutType: this.data.general.calloutType.trim() || "note" };
	}

	/** Which groups of built-in shortcuts are active, for the tooltips of the selection toolbar. */
	shortcutGroups(): Record<ShortcutGroup, boolean> {
		return {
			formatting: this.isEnabled("formatting") && this.data.formatting.shortcuts,
			blocks: this.isEnabled("block-actions") && this.data.blockActions.blockShortcuts,
			turnInto: this.isEnabled("block-actions") && this.data.blockActions.turnIntoShortcuts,
		};
	}

	/** Loads the modules that are on and unloads the others, then refreshes what they draw. */
	private applyModules(): void {
		for (const module of this.modules) this.setLoaded(module, this.isEnabled(module.id));
		const headerWanted = this.isEnabled("covers") || this.isEnabled("page-icons");
		const headerWasLoaded = this.loaded.has(this.pageHeader);
		this.setLoaded(this.pageHeader, headerWanted);
		// A header that was already running needs to redraw for the module that changed.
		if (headerWanted && headerWasLoaded) this.pageHeader.refresh();
		this.refreshEditors();
	}

	private setLoaded(child: QuireModule | PageHeader, wanted: boolean): void {
		if (wanted && !this.loaded.has(child)) {
			this.loaded.add(child);
			this.addChild(child);
		} else if (!wanted && this.loaded.has(child)) {
			this.loaded.delete(child);
			this.removeChild(child);
		}
	}

	private refreshEditors(): void {
		this.editorExtensions.length = 0;
		for (const module of this.modules) {
			if (this.loaded.has(module)) this.editorExtensions.push(...module.editorExtensions());
		}
		this.app.workspace.updateOptions();
	}
}
