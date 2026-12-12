/**
 * Everything Quire stores in its data.json: which modules are on, and the
 * settings of each part. Notes themselves only ever hold plain Markdown and
 * frontmatter.
 */

import type { ColorChoice } from "../modules/colors/colors";
import { DEFAULT_PAGE_SETTINGS, type PageSettings } from "../page/settings";

export const MODULE_IDS = [
	"slash-menu",
	"block-handles",
	"block-actions",
	"formatting",
	"selection-toolbar",
	"colors",
	"covers",
	"page-icons",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

export interface QuireData {
	/** Whether each module is on. A module missing here is on. */
	modules: Partial<Record<ModuleId, boolean>>;
	general: {
		/** Callout type used by the "Callout" and "Toggle" blocks. */
		calloutType: string;
	};
	slashMenu: {
		/** Faint "Type / to insert a block" hint on the cursor's empty line. */
		emptyLineHint: boolean;
		/** Moment.js format of the "Today" item. */
		dateFormat: string;
	};
	blockActions: {
		blockShortcuts: boolean;
		turnIntoShortcuts: boolean;
	};
	formatting: {
		shortcuts: boolean;
	};
	colors: {
		/** The last color picked, offered first in the color menu. */
		lastUsed: ColorChoice | null;
	};
	page: PageSettings;
	/** Set once the settings of Blockwise and Canopy have been looked for and copied. */
	imported: boolean;
}

export const DEFAULT_DATA: QuireData = {
	modules: {},
	general: { calloutType: "note" },
	slashMenu: { emptyLineHint: true, dateFormat: "YYYY-MM-DD" },
	blockActions: { blockShortcuts: true, turnIntoShortcuts: true },
	formatting: { shortcuts: true },
	colors: { lastUsed: null },
	page: DEFAULT_PAGE_SETTINGS,
	imported: false,
};

/** Saved data merged over the defaults, one level deep, so new settings get their default. */
export function withDefaults(saved: Partial<QuireData> | null): QuireData {
	const data = structuredClone(DEFAULT_DATA);
	if (!saved) return data;
	data.modules = { ...saved.modules };
	data.general = { ...data.general, ...saved.general };
	data.slashMenu = { ...data.slashMenu, ...saved.slashMenu };
	data.blockActions = { ...data.blockActions, ...saved.blockActions };
	data.formatting = { ...data.formatting, ...saved.formatting };
	data.colors = { ...data.colors, ...saved.colors };
	data.page = { ...data.page, ...saved.page };
	data.imported = saved.imported ?? false;
	return data;
}
