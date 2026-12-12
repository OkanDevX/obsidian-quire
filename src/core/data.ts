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
	"block-selection",
	"outliner",
	"formatting",
	"selection-toolbar",
	"colors",
	"covers",
	"page-icons",
	"file-icons",
	"columns",
	"buttons",
	"custom-commands",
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
	blockSelection: {
		/** Esc selects the block under the cursor. */
		escapeSelects: boolean;
	};
	outliner: {
		/** Zoom into a list item or heading, hiding the rest of the note. */
		zoom: boolean;
		/** A click on a list bullet zooms into that item. */
		bulletClickZooms: boolean;
		/** Ctrl/Cmd+A selects the line, then the block, then everything. */
		smartSelectAll: boolean;
		/** The cursor never sits between a list item's start and its text. */
		stickyCursor: boolean;
	};
	colors: {
		/** The last color picked, offered first in the color menu. */
		lastUsed: ColorChoice | null;
	};
	page: PageSettings;
	icons: IconSettings;
	/** Commands pinned to the toolbar, the slash menu, the right-click menu and the note header. */
	pinned: Record<"toolbar" | "slash" | "editorMenu" | "viewHeader", PinnedCommand[]>;
	/** Set once the settings of Blockwise and Canopy have been looked for and copied. */
	imported: boolean;
}

export interface PinnedCommand {
	/** Command id, such as `editor:toggle-bold`. */
	id: string;
	/** Line icon shown for it. */
	icon: string;
}

/** An icon as stored: emoji, `lucide:<name>` or an image link, and a color for line icons. */
export interface StoredIcon {
	icon: string;
	color: string | null;
}

/** Every note in `folder`, and in its subfolders, gets this icon unless it has its own. */
export interface FolderRule extends StoredIcon {
	folder: string;
}

export interface IconSettings {
	showInExplorer: boolean;
	showInTabs: boolean;
	showInLinks: boolean;
	/** Icons of folders and files, by path. Notes keep theirs in their frontmatter instead. */
	paths: Record<string, StoredIcon>;
	rules: FolderRule[];
}

export const DEFAULT_DATA: QuireData = {
	modules: {},
	general: { calloutType: "note" },
	slashMenu: { emptyLineHint: true, dateFormat: "YYYY-MM-DD" },
	blockActions: { blockShortcuts: true, turnIntoShortcuts: true },
	formatting: { shortcuts: true },
	blockSelection: { escapeSelects: true },
	outliner: { zoom: true, bulletClickZooms: true, smartSelectAll: true, stickyCursor: true },
	colors: { lastUsed: null },
	page: DEFAULT_PAGE_SETTINGS,
	icons: { showInExplorer: true, showInTabs: true, showInLinks: true, paths: {}, rules: [] },
	pinned: { toolbar: [], slash: [], editorMenu: [], viewHeader: [] },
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
	data.outliner = { ...data.outliner, ...saved.outliner };
	data.blockSelection = { ...data.blockSelection, ...saved.blockSelection };
	data.colors = { ...data.colors, ...saved.colors };
	data.page = { ...data.page, ...saved.page };
	data.icons = { ...data.icons, ...saved.icons };
	data.pinned = { ...data.pinned, ...saved.pinned };
	data.imported = saved.imported ?? false;
	return data;
}
