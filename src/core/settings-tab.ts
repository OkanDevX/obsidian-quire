/**
 * Quire's settings, built from Obsidian's own setting definitions so they look
 * like the rest of the settings, follow the theme and show up in settings
 * search.
 *
 * The first screen lists the modules by category. Each module opens its own
 * page with its on/off switch, a warning when another plugin does the same
 * job, and its options.
 */

import {
	type App,
	Notice,
	Platform,
	PluginSettingTab,
	type SettingDefinition,
	type SettingDefinitionItem,
	type SettingDefinitionPage,
	type SettingGroupItem,
} from "obsidian";
import type QuirePlugin from "../main";
import { activeConflicts, BLOCKWISE, CANOPY, disablePlugin, isPluginEnabled } from "./conflicts";
import { MODULE_IDS, type ModuleId, type QuireData } from "./data";
import { CATEGORIES, type Conflict, type QuireModule } from "./module";

const MODULE_PREFIX = "module.";

export class QuireSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: QuirePlugin,
	) {
		super(app, plugin);
		this.icon = "book-open-text";
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const items: SettingDefinitionItem[] = [];

		const legacy = [BLOCKWISE, CANOPY];
		items.push({
			type: "group",
			heading: "Moving from Blockwise and Canopy",
			visible: () => activeConflicts(this.app, legacy).length > 0,
			items: legacy.map((c) => this.conflictRow(c, "Quire includes everything it does, so both would run at once.")),
		});

		for (const category of CATEGORIES) {
			const pages: SettingGroupItem[] = this.plugin.modules.filter((m) => m.category === category.id).map((m) => this.modulePage(m));
			if (category.id === "page") pages.push(this.pageDisplayPage());
			items.push({ type: "group", heading: category.name, items: pages });
		}

		items.push({
			type: "group",
			heading: "General",
			items: [
				{
					name: "Callout type",
					desc: "Type of new callouts and toggles, for example note, info or tip.",
					control: { type: "text", key: "general.calloutType", placeholder: "note" },
				},
				{
					name: "Import settings from Blockwise and Canopy",
					desc: "Copy the settings of these plugins into Quire. Your notes need no changes: Quire reads them the same way.",
					render: (setting) => {
						setting.addButton((button) => button.setButtonText("Import").onClick(() => void this.importOld()));
					},
				},
			],
		});
		return items;
	}

	getControlValue(key: string): unknown {
		if (key.startsWith(MODULE_PREFIX)) return this.plugin.data.modules[key.slice(MODULE_PREFIX.length) as ModuleId] !== false;
		const [section, name] = key.split(".") as [keyof QuireData, string];
		return (this.plugin.data[section] as Record<string, unknown> | undefined)?.[name];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key.startsWith(MODULE_PREFIX)) {
			const id = key.slice(MODULE_PREFIX.length) as ModuleId;
			if (MODULE_IDS.includes(id)) await this.plugin.setModuleEnabled(id, value === true);
			// Refresh the On/Off labels and warnings of the module list.
			this.update();
			return;
		}
		const [section, name] = key.split(".") as [keyof QuireData, string];
		const target = this.plugin.data[section] as Record<string, unknown> | undefined;
		if (!target || !(name in target)) return;
		target[name] = value;
		await this.plugin.saveSettings();
	}

	private modulePage(module: QuireModule): SettingDefinitionPage {
		const unavailable = module.desktopOnly && Platform.isMobile;
		const switchRow: SettingDefinition = {
			name: module.name,
			desc: unavailable ? `${module.description} Not available on mobile yet.` : module.description,
			control: { type: "toggle", key: MODULE_PREFIX + module.id, disabled: unavailable },
		};
		const conflictRows = module.conflicts.map((c) =>
			this.conflictRow(c, `It does the same job as ${module.name}, so both would run at once. Turn one of them off.`, module.id),
		);
		return {
			type: "page",
			id: module.id,
			name: module.name,
			desc: module.description,
			displayValue: () => (this.plugin.isEnabled(module.id) ? "On" : "Off"),
			status: () => (this.plugin.isEnabled(module.id) && activeConflicts(this.app, module.conflicts).length > 0 ? "warning" : null),
			items: [{ type: "group", items: [switchRow, ...conflictRows] }, ...module.settingItems()],
		};
	}

	/** Settings that Covers and Page icons share. */
	private pageDisplayPage(): SettingDefinitionPage {
		const shown = () => this.plugin.isEnabled("covers") || this.plugin.isEnabled("page-icons");
		return {
			type: "page",
			id: "page-display",
			name: "Cover and icon display",
			desc: "Where covers and page icons show, and the buttons that add them.",
			visible: shown,
			items: [
				{
					type: "group",
					heading: "Where to show",
					items: [
						{ name: "Reading view", control: { type: "toggle", key: "page.showInReading" } },
						{ name: "Live Preview", control: { type: "toggle", key: "page.showInLivePreview" } },
						{ name: "Source mode", control: { type: "toggle", key: "page.showInSource" } },
					],
				},
				{
					type: "group",
					heading: "Controls",
					items: [
						{
							name: "Add buttons on hover",
							desc: "Show \"Add cover\" and \"Add icon\" when you hover the top of a note that has none.",
							control: { type: "toggle", key: "page.showAddButtons" },
						},
						{
							name: "Hide cover and icon properties",
							desc: "Hide banner, banner_y, banner_height, banner_fade, icon and icon_color in the Properties view. They stay in the file.",
							control: { type: "toggle", key: "page.hideProperties" },
						},
					],
				},
			],
		};
	}

	/** A warning row, shown while `conflict` is on, with a button that turns it off. */
	private conflictRow(conflict: Conflict, explanation: string, moduleId?: ModuleId): SettingDefinition {
		return {
			id: `conflict-${conflict.id}`,
			name: `${conflict.name} is also on`,
			desc: explanation,
			searchable: false,
			visible: () => isPluginEnabled(this.app, conflict) && (!moduleId || this.plugin.isEnabled(moduleId)),
			render: (setting) => {
				setting.nameEl.addClass("mod-warning");
				setting.addButton((button) =>
					button
						.setButtonText(`Turn off ${conflict.name}`)
						.setWarning()
						.onClick(async () => {
							await disablePlugin(this.app, conflict);
							new Notice(`${conflict.name} is now off.`);
							this.update();
						}),
				);
			},
		};
	}

	private async importOld(): Promise<void> {
		const found = await this.plugin.importOldSettings();
		new Notice(found.length > 0 ? `Imported the settings of ${found.join(" and ")}.` : "Found no Blockwise or Canopy settings to import.");
		this.update();
	}
}
