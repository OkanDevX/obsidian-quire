/**
 * Finds other plugins that do the same job as a module, so the settings can
 * say so. Obsidian does not declare its plugin registries in its type
 * definitions, so they are read defensively.
 */

import type { App } from "obsidian";
import type { Conflict } from "./module";

interface PluginRegistries {
	plugins?: {
		enabledPlugins?: Set<string>;
		disablePluginAndSave?(id: string): Promise<void>;
	};
	internalPlugins?: {
		getPluginById?(id: string): { enabled?: boolean; disable?(save: boolean): void } | null;
	};
}

function registries(app: App): PluginRegistries {
	return app as unknown as PluginRegistries;
}

export function isPluginEnabled(app: App, conflict: Conflict): boolean {
	const r = registries(app);
	if (conflict.core) return r.internalPlugins?.getPluginById?.(conflict.id)?.enabled === true;
	return r.plugins?.enabledPlugins?.has(conflict.id) === true;
}

export function activeConflicts(app: App, conflicts: Conflict[]): Conflict[] {
	return conflicts.filter((c) => isPluginEnabled(app, c));
}

/** Turns the other plugin off and saves that, as its switch in Obsidian's settings would. */
export async function disablePlugin(app: App, conflict: Conflict): Promise<void> {
	const r = registries(app);
	if (conflict.core) r.internalPlugins?.getPluginById?.(conflict.id)?.disable?.(true);
	else await r.plugins?.disablePluginAndSave?.(conflict.id);
}

/** The plugins Quire grew out of: every module they had conflicts with them. */
export const BLOCKWISE: Conflict = { id: "blockwise", name: "Blockwise" };
export const CANOPY: Conflict = { id: "canopy", name: "Canopy" };
