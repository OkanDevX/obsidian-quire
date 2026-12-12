/**
 * Copies the settings of Blockwise and Canopy, the plugins Quire grew out of,
 * so people who used them keep their choices. Only values of the expected
 * type are copied; anything else keeps Quire's default.
 */

import type { App } from "obsidian";
import { DEFAULT_PAGE_SETTINGS, type PageSettings } from "../page/settings";
import type { ModuleId, QuireData } from "./data";

type Json = Record<string, unknown>;

async function readPluginData(app: App, id: string): Promise<Json | null> {
	const path = `${app.vault.configDir}/plugins/${id}/data.json`;
	try {
		if (!(await app.vault.adapter.exists(path))) return null;
		const parsed: unknown = JSON.parse(await app.vault.adapter.read(path));
		return parsed && typeof parsed === "object" ? (parsed as Json) : null;
	} catch {
		return null;
	}
}

function copy<T extends object>(target: T, key: keyof T, value: unknown): void {
	if (value !== undefined && typeof value === typeof target[key]) target[key] = value as T[keyof T];
}

function applyBlockwise(data: QuireData, old: Json): void {
	const moduleSwitches: [string, ModuleId][] = [
		["slashMenu", "slash-menu"],
		["selectionToolbar", "selection-toolbar"],
		["blockHandles", "block-handles"],
	];
	for (const [key, id] of moduleSwitches) {
		if (typeof old[key] === "boolean") data.modules[id] = old[key];
	}
	copy(data.slashMenu, "emptyLineHint", old.emptyLineHint);
	copy(data.slashMenu, "dateFormat", old.dateFormat);
	copy(data.formatting, "shortcuts", old.formattingShortcuts);
	copy(data.blockActions, "blockShortcuts", old.blockShortcuts);
	copy(data.blockActions, "turnIntoShortcuts", old.turnIntoShortcuts);
	copy(data.general, "calloutType", old.calloutType);
}

function applyCanopy(data: QuireData, old: Json): void {
	for (const key of Object.keys(DEFAULT_PAGE_SETTINGS) as (keyof PageSettings)[]) {
		if (key === "recentIcons") {
			if (Array.isArray(old.recentIcons)) data.page.recentIcons = old.recentIcons.filter((v): v is string => typeof v === "string");
		} else {
			copy(data.page, key, old[key]);
		}
	}
}

/** Copies whatever settings of the old plugins exist into `data`, and names the plugins found. */
export async function importOldSettings(app: App, data: QuireData): Promise<string[]> {
	const found: string[] = [];
	const blockwise = await readPluginData(app, "blockwise");
	if (blockwise) {
		applyBlockwise(data, blockwise);
		found.push("Blockwise");
	}
	const canopy = await readPluginData(app, "canopy");
	if (canopy) {
		applyCanopy(data, canopy);
		found.push("Canopy");
	}
	return found;
}
