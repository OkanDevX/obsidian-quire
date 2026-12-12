/**
 * Everything the slash menu (and the `+` handle) can insert, by category.
 *
 * The aim is the one Notion's menu has: show people what a note can hold.
 * Where Obsidian has its own command for an item (footnote, comment, tag,
 * template…), the item runs that command, so the result is exactly what
 * Obsidian writes.
 */

import type { EditorView } from "@codemirror/view";
import { type App, moment, Notice, normalizePath, requestUrl, type TFile } from "obsidian";
import type { ModuleId } from "../../core/data";
import { BLOCK_TYPES, type BlockTypeId, getBlockType } from "../../editor/blocks";
import { insertInline, insertSnippet, type OpsOptions, prepareBlockLine, turnInto } from "../../editor/ops";
import { MEDIA, type MediaChoice, type MediaKind, MediaPickerModal } from "./media-picker";
import { normalizeUrl, PromptModal } from "./prompt-modal";

export type InsertCategory = "basic" | "media" | "notes" | "advanced" | "inline" | "custom" | "callouts";

export const INSERT_CATEGORIES: { id: InsertCategory; name: string }[] = [
	{ id: "basic", name: "Basic blocks" },
	{ id: "media", name: "Media" },
	{ id: "notes", name: "Notes and links" },
	{ id: "advanced", name: "Advanced" },
	{ id: "inline", name: "Inline" },
	{ id: "custom", name: "Your commands" },
	{ id: "callouts", name: "Callouts" },
];

export interface InsertContext {
	app: App;
	view: EditorView;
	/** The note being edited, if any. */
	file: TFile | null;
	options: OpsOptions;
	dateFormat: string;
	/** Opens the button builder of the Buttons module. */
	insertButton(): void;
}

/** What decides whether an item is offered. */
export interface InsertEnv {
	app: App;
	isEnabled(id: ModuleId): boolean;
}

export interface InsertItem {
	id: string;
	name: string;
	icon: string;
	category: InsertCategory;
	/** Markdown it writes, shown on the right like a shortcut. */
	hint?: string;
	/** Extra words the search matches. */
	aliases: string[];
	/** Left out of the full list, but found when typing, so the list stays short. */
	searchOnly?: boolean;
	/** Writes inline Markdown only, so it also fits in a table cell. */
	inline?: boolean;
	/** False when what the item needs is missing, such as a core plugin or a module that is off. */
	available?: (env: InsertEnv) => boolean;
	run: (ctx: InsertContext) => void;
}

const BLOCK_HINTS: Partial<Record<BlockTypeId, string>> = {
	h1: "#",
	h2: "##",
	h3: "###",
	h4: "####",
	bullet: "-",
	numbered: "1.",
	todo: "[]",
	quote: ">",
	code: "```",
};

const TABLE = "| Column 1 | Column 2 |\n| --- | --- |\n|  |  |";
const MERMAID = "```mermaid\nflowchart TD\n    A[Start] --> B[End]\n```";
const BASE = "```base\nviews:\n  - type: table\n    name: Table\n```";

/** Callout types Obsidian styles out of the box. */
const CALLOUT_TYPES: [string, string, string[]][] = [
	["note", "pencil", []],
	["abstract", "clipboard-list", ["summary", "tldr"]],
	["info", "info", []],
	["todo", "circle-check", []],
	["tip", "flame", ["hint", "important"]],
	["success", "check", ["check", "done"]],
	["question", "circle-help", ["help", "faq"]],
	["warning", "triangle-alert", ["caution", "attention"]],
	["failure", "x", ["fail", "missing"]],
	["danger", "zap", ["error"]],
	["bug", "bug", []],
	["example", "list", []],
	["quote", "quote", ["cite"]],
];

interface AppWithRegistries {
	commands?: { commands?: Record<string, unknown>; executeCommandById?(id: string): boolean };
	plugins?: { enabledPlugins?: Set<string> };
	internalPlugins?: { getPluginById?(id: string): { enabled?: boolean } | null };
}

function registries(app: App): AppWithRegistries {
	return app as unknown as AppWithRegistries;
}

const hasCommand = (id: string) => (env: InsertEnv) => Boolean(registries(env.app).commands?.commands?.[id]);
const pluginOn = (id: string) => (env: InsertEnv) => registries(env.app).plugins?.enabledPlugins?.has(id) === true;
const corePluginOn = (id: string) => (env: InsertEnv) => registries(env.app).internalPlugins?.getPluginById?.(id)?.enabled === true;
const moduleOn = (id: ModuleId) => (env: InsertEnv) => env.isEnabled(id);

/** A callout with `count` empty column callouts inside, which the Columns module lays out side by side. */
export function columnsSnippet(count: number): { text: string; cursor: number } {
	const column = "> > [!column]\n> > ";
	const text = `> [!columns]\n${Array.from({ length: count }, () => column).join("\n>\n")}`;
	return { text, cursor: "> [!columns]\n".length + column.length };
}

/** Runs one of Obsidian's (or another plugin's) commands at the cursor. */
function command(id: string) {
	return (ctx: InsertContext) => {
		if (!registries(ctx.app).commands?.executeCommandById?.(id)) new Notice("That command is not available here.");
	};
}

export function buildInsertItems(): InsertItem[] {
	const blockOrder: BlockTypeId[] = ["text", "h1", "h2", "h3", "h4", "bullet", "numbered", "todo", "toggle", "quote", "callout", "code"];
	const blocks: InsertItem[] = blockOrder.map((id) => {
		const type = getBlockType(id);
		return {
			id: type.id,
			name: type.name,
			icon: type.icon,
			category: "basic",
			hint: BLOCK_HINTS[id],
			aliases: type.aliases,
			run: (ctx) => {
				prepareBlockLine(ctx.view);
				turnInto(ctx.view, type.id, ctx.options);
			},
		};
	});
	// Keep the block types and this list in step.
	if (blockOrder.length !== BLOCK_TYPES.length) console.warn("Quire: slash menu is missing a block type");
	blocks.splice(blocks.length - 1, 0, {
		id: "divider",
		name: "Divider",
		icon: "minus",
		category: "basic",
		hint: "---",
		aliases: ["hr", "line", "separator", "rule", "---"],
		run: (ctx) => insertSnippet(ctx.view, "---", { blankLineBefore: true, lineAfter: true }),
	});

	const media = (kind: MediaKind, name: string, icon: string, aliases: string[]): InsertItem => ({
		id: kind,
		name,
		icon,
		category: kind === "canvas" ? "notes" : "media",
		aliases,
		run: (ctx) => pickMedia(ctx, kind),
	});

	const items: InsertItem[] = [
		...blocks,

		media("image", "Image", "image", ["picture", "photo", "img", "png", "jpg"]),
		media("video", "Video", "film", ["movie", "mp4", "clip"]),
		media("audio", "Audio", "volume-2", ["sound", "music", "mp3", "recording"]),
		media("pdf", "PDF", "file-text", ["document", "pdf"]),
		media("file", "File", "paperclip", ["attachment", "upload"]),
		{
			id: "web-embed",
			name: "Web embed",
			icon: "globe",
			category: "media",
			aliases: ["youtube", "twitter", "x", "tweet", "iframe", "embed", "url"],
			run: (ctx) => askForUrl(ctx, "Embed a web page", "YouTube and X (Twitter) links show inline.", (url) => insertBlockLine(ctx, `![](${url})`)),
		},
		{
			id: "bookmark",
			name: "Web bookmark",
			icon: "bookmark",
			category: "media",
			aliases: ["link", "url", "website"],
			run: (ctx) => askForUrl(ctx, "Add a web bookmark", "The page's title becomes the link text.", (url) => void insertBookmark(ctx, url)),
		},

		{
			id: "link",
			inline: true,
			name: "Link to note",
			icon: "link",
			category: "notes",
			hint: "[[",
			aliases: ["wikilink", "page", "mention", "[["],
			run: (ctx) => insertInline(ctx.view, "[[]]", -2),
		},
		{
			id: "new-note",
			name: "New note",
			icon: "file-plus",
			category: "notes",
			aliases: ["page", "subpage", "sub-page", "create"],
			run: (ctx) => createNote(ctx),
		},
		{
			id: "embed",
			inline: true,
			name: "Embed note",
			icon: "file-input",
			category: "notes",
			hint: "![[",
			aliases: ["transclude", "![["],
			run: (ctx) => insertInline(ctx.view, "![[]]", -2),
		},
		{
			id: "heading-link",
			inline: true,
			name: "Link to heading",
			icon: "heading",
			category: "notes",
			hint: "[[#",
			aliases: ["section", "anchor", "toc"],
			run: (ctx) => insertInline(ctx.view, "[[#]]", -2),
		},
		{
			id: "block-link",
			inline: true,
			name: "Link to block",
			icon: "square-dashed-mouse-pointer",
			category: "notes",
			hint: "[[^^",
			aliases: ["reference", "block reference", "paragraph"],
			run: (ctx) => insertInline(ctx.view, "[[^^]]", -2),
		},
		media("canvas", "Canvas", "layout-dashboard", ["board", "whiteboard"]),
		{
			id: "excalidraw",
			name: "Excalidraw drawing",
			icon: "pencil-ruler",
			category: "notes",
			aliases: ["drawing", "sketch", "draw", "diagram"],
			available: hasCommand("obsidian-excalidraw-plugin:excalidraw-autocreate-and-embed"),
			run: command("obsidian-excalidraw-plugin:excalidraw-autocreate-and-embed"),
		},

		{
			id: "table",
			name: "Table",
			icon: "table",
			category: "advanced",
			aliases: ["grid", "rows"],
			run: (ctx) => insertSnippet(ctx.view, TABLE, { blankLineBefore: true, cursor: 2, selectLength: "Column 1".length }),
		},
		...[2, 3].map(
			(count): InsertItem => ({
				id: `columns-${count}`,
				name: `${count} columns`,
				icon: count === 2 ? "columns-2" : "columns-3",
				category: "advanced",
				aliases: ["columns", "layout", "side by side", "grid"],
				available: moduleOn("columns"),
				run: (ctx) => {
					const snippet = columnsSnippet(count);
					insertSnippet(ctx.view, snippet.text, { blankLineBefore: true, cursor: snippet.cursor });
				},
			}),
		),
		{
			id: "button",
			name: "Button",
			icon: "mouse-pointer-click",
			category: "advanced",
			aliases: ["action", "run", "trigger", "click"],
			available: moduleOn("buttons"),
			run: (ctx) => ctx.insertButton(),
		},
		{
			id: "math",
			name: "Math block",
			icon: "sigma",
			category: "advanced",
			hint: "$$",
			aliases: ["equation", "latex", "tex", "formula", "$$"],
			run: (ctx) => insertSnippet(ctx.view, "$$\n\n$$", { cursor: 3 }),
		},
		{
			id: "mermaid",
			name: "Mermaid diagram",
			icon: "workflow",
			category: "advanced",
			aliases: ["diagram", "flowchart", "chart", "graph", "sequence"],
			run: (ctx) => insertSnippet(ctx.view, MERMAID, { cursor: "```mermaid\n".length, selectLength: "flowchart TD".length }),
		},
		{
			id: "base",
			name: "Base",
			icon: "layout-list",
			category: "advanced",
			aliases: ["database", "bases", "view", "table view", "cards"],
			available: corePluginOn("bases"),
			run: (ctx) => insertSnippet(ctx.view, BASE, { blankLineBefore: true }),
		},
		{
			id: "query",
			name: "Search results",
			icon: "search",
			category: "advanced",
			aliases: ["query", "search", "find"],
			available: corePluginOn("global-search"),
			run: (ctx) => insertSnippet(ctx.view, "```query\n\n```", { cursor: "```query\n".length }),
		},
		{
			id: "dataview",
			name: "Dataview query",
			icon: "database",
			category: "advanced",
			aliases: ["dataview", "dql", "query"],
			available: pluginOn("dataview"),
			run: (ctx) => insertSnippet(ctx.view, "```dataview\nLIST\n```", { cursor: "```dataview\n".length, selectLength: 4 }),
		},
		{
			id: "template",
			name: "Template",
			icon: "files",
			category: "advanced",
			aliases: ["snippet", "boilerplate"],
			available: hasCommand("templates:insert-template"),
			run: command("templates:insert-template"),
		},
		{
			id: "comment",
			inline: true,
			name: "Comment",
			icon: "message-square-dashed",
			category: "advanced",
			hint: "%%",
			aliases: ["hidden", "note to self", "%%"],
			run: command("editor:toggle-comments"),
		},

		{
			id: "today",
			inline: true,
			name: "Today",
			icon: "calendar",
			category: "inline",
			aliases: ["date", "day"],
			run: (ctx) => insertInline(ctx.view, moment().format(ctx.dateFormat)),
		},
		{
			id: "now",
			inline: true,
			name: "Now",
			icon: "clock",
			category: "inline",
			aliases: ["time", "date", "timestamp"],
			run: (ctx) => insertInline(ctx.view, moment().format(`${ctx.dateFormat} HH:mm`)),
		},
		{
			id: "tag",
			inline: true,
			name: "Tag",
			icon: "tag",
			category: "inline",
			hint: "#",
			aliases: ["label", "hashtag"],
			run: command("editor:insert-tag"),
		},
		{
			id: "inline-math",
			inline: true,
			name: "Inline math",
			icon: "pi",
			category: "inline",
			hint: "$",
			aliases: ["equation", "latex", "$"],
			run: command("editor:toggle-inline-math"),
		},
		{
			id: "footnote",
			name: "Footnote",
			icon: "superscript",
			category: "inline",
			hint: "[^]",
			aliases: ["reference", "citation", "note"],
			run: command("editor:insert-footnote"),
		},

		...CALLOUT_TYPES.map(
			([type, icon, aliases]): InsertItem => ({
				id: `callout-${type}`,
				name: `${type.charAt(0).toUpperCase()}${type.slice(1)} callout`,
				icon,
				category: "callouts",
				aliases: [type, ...aliases, "callout", "admonition"],
				searchOnly: true,
				run: (ctx) => {
					prepareBlockLine(ctx.view);
					turnInto(ctx.view, "callout", { ...ctx.options, calloutType: type });
				},
			}),
		),
	];
	return items;
}

/* ------------------------------------------------------------------ */

/** Puts `text` on a line of its own: the cursor's line when it is empty, else below the block. */
function insertBlockLine(ctx: InsertContext, text: string): void {
	insertSnippet(ctx.view, text, { lineAfter: true });
	ctx.view.focus();
}

function pickMedia(ctx: InsertContext, kind: MediaKind): void {
	const picker = new MediaPickerModal(ctx.app, kind, ctx.file?.path ?? "", (choice) => insertMedia(ctx, kind, choice));
	picker.onCancel = () => ctx.view.focus();
	picker.open();
}

function insertMedia(ctx: InsertContext, kind: MediaKind, choice: MediaChoice): void {
	if ("url" in choice) return insertBlockLine(ctx, `![](${choice.url})`);
	const link = ctx.app.fileManager.generateMarkdownLink(choice.file, ctx.file?.path ?? "");
	// A plain file is a link to open; everything else shows inline.
	const embed = kind !== "file" || isEmbeddable(choice.file);
	insertBlockLine(ctx, embed ? `!${link}` : link);
}

/** Whether Obsidian can show the file inline. */
function isEmbeddable(file: TFile): boolean {
	const ext = file.extension.toLowerCase();
	return Object.values(MEDIA).some((spec) => spec.extensions?.includes(ext)) || ext === "md" || ext === "base";
}

function askForUrl(ctx: InsertContext, title: string, description: string, onUrl: (url: string) => void): void {
	const modal = new PromptModal(
		ctx.app,
		{
			title,
			label: description,
			placeholder: "https://…",
			button: "Insert",
			validate: (v) => (normalizeUrl(v) ? null : "That is not a web address."),
		},
		(v) => onUrl(normalizeUrl(v) ?? v),
	);
	modal.onCancel = () => ctx.view.focus();
	modal.open();
}

async function insertBookmark(ctx: InsertContext, url: string): Promise<void> {
	const title = (await pageTitle(url)) ?? new URL(url).hostname;
	const text = title.replace(/[[\]]/g, "");
	insertBlockLine(ctx, `[${text}](${url})`);
}

/** The `<title>` of a web page, or null when it cannot be read within a few seconds. */
async function pageTitle(url: string): Promise<string | null> {
	const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4000));
	const fetch = requestUrl({ url, throw: false })
		.then((response) => {
			if (response.status >= 400) return null;
			const match = /<title[^>]*>([^<]*)<\/title>/i.exec(response.text);
			const doc = match ? new DOMParser().parseFromString(match[1], "text/html") : null;
			return doc?.documentElement.textContent?.trim() || null;
		})
		.catch(() => null);
	return Promise.race([fetch, timeout]);
}

function createNote(ctx: InsertContext): void {
	const modal = new PromptModal(
		ctx.app,
		{
			title: "New note",
			label: "Name",
			placeholder: "Untitled",
			button: "Create",
			validate: (v) => (/[\\/:]/.test(v) ? "A note name cannot contain \\, / or :." : null),
		},
		(name) => void createAndLink(ctx, name),
	);
	modal.onCancel = () => ctx.view.focus();
	modal.open();
}

async function createAndLink(ctx: InsertContext, name: string): Promise<void> {
	const { app } = ctx;
	const sourcePath = ctx.file?.path ?? "";
	const folder = app.fileManager.getNewFileParent(sourcePath);
	const path = normalizePath(`${folder.path}/${name}.md`);
	let file = app.vault.getFileByPath(path);
	try {
		file ??= await app.vault.create(path, "");
	} catch (err) {
		console.error("Quire: could not create the note", err);
		new Notice("Could not create the note.");
		return;
	}
	insertInline(ctx.view, app.fileManager.generateMarkdownLink(file, sourcePath));
	ctx.view.focus();
}
