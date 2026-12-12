/**
 * Buttons in notes, written as a `quire-button` code block:
 *
 *     ```quire-button
 *     name New meeting note
 *     type note(Meeting {{date}}, tab)
 *     action Templates/Meeting
 *     color blue
 *     ```
 *
 * The keys follow the Buttons plugin (`name`, `type`, `action`, `color`), so
 * its blocks move over by renaming the code block. `key: value` works too.
 *
 * - `type command`: `action` is a command, by name as in the command palette or by id.
 * - `type link`: `action` is a web address, an `obsidian://` link, or a note (`[[Note]]`).
 * - `type note(Title)`: creates a note named Title and opens it; `action` is an
 *   optional template note. `note(Title, split)` opens it beside, `note(Title, here)`
 *   in the same tab; a new tab otherwise. `{{title}}`, `{{date}}`, `{{time}}` and
 *   `{{date:YYYY-MM-DD}}` are filled in, in the title and the template.
 */

import { type App, moment, Notice, normalizePath, type PaneType, TFile } from "obsidian";
import { findCommand, runCommand } from "../../core/commands";

export type ButtonType = "command" | "link" | "note";

export interface ButtonSpec {
	name: string;
	type: ButtonType;
	action: string;
	color: string | null;
	/** For `note`: the new note's title, and where to open it. */
	noteTitle?: string;
	openIn?: "tab" | "split" | "here";
}

export const BUTTON_COLORS = ["accent", "red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

export function parseButton(source: string): ButtonSpec | { error: string } {
	const fields: Record<string, string> = {};
	for (const raw of source.split("\n")) {
		const match = /^\s*([a-zA-Z]+)\s*:?\s*(.*?)\s*$/.exec(raw);
		if (match) fields[match[1].toLowerCase()] = match[2];
	}
	const name = fields.name || "Button";
	const typeText = (fields.type ?? "").trim();
	const color = fields.color ? fields.color.toLowerCase() : null;
	const action = fields.action ?? "";

	const note = /^note\s*\(\s*([^,)]*?)\s*(?:,\s*(\w+)\s*)?\)$/i.exec(typeText);
	if (note) {
		const where = (note[2] ?? "tab").toLowerCase();
		const openIn = where === "split" ? "split" : where === "here" || where === "same" ? "here" : "tab";
		return { name, type: "note", action, color, noteTitle: note[1] || "Untitled", openIn };
	}
	const type = typeText.toLowerCase();
	if (type !== "command" && type !== "link") {
		return { error: typeText ? `Unknown button type "${typeText}". Use command, link or note(Title).` : "The button has no type." };
	}
	if (!action) return { error: "The button has no action." };
	return { name, type, action, color };
}

/** The code block's text for a button, in the same key order as the Buttons plugin. */
export function buttonSource(spec: ButtonSpec): string {
	const type = spec.type === "note" ? `note(${spec.noteTitle ?? "Untitled"}${spec.openIn && spec.openIn !== "tab" ? `, ${spec.openIn}` : ""})` : spec.type;
	const lines = [`name ${spec.name}`, `type ${type}`];
	if (spec.action) lines.push(`action ${spec.action}`);
	if (spec.color) lines.push(`color ${spec.color}`);
	return lines.join("\n");
}

/** Fills in `{{title}}`, `{{date}}`, `{{time}}` and `{{date:FORMAT}}`, as Obsidian's core templates do. */
export function fillTemplate(text: string, title: string): string {
	return text.replace(/{{\s*(title|date|time)\s*(?::([^}]*))?}}/gi, (_, key: string, format?: string) => {
		const name = key.toLowerCase();
		if (name === "title") return title;
		return moment().format(format?.trim() || (name === "date" ? "YYYY-MM-DD" : "HH:mm"));
	});
}

export function renderButton(app: App, source: string, el: HTMLElement, sourcePath: string): void {
	const spec = parseButton(source);
	const button = el.createEl("button", { cls: "quire-note-button" });
	if ("error" in spec) {
		button.setText("Button");
		button.disabled = true;
		button.setAttr("aria-label", spec.error);
		el.createDiv({ cls: "quire-button-error mod-warning", text: spec.error });
		return;
	}
	button.setText(spec.name);
	if (spec.color === "accent") button.addClass("mod-cta");
	else if (spec.color && BUTTON_COLORS.includes(spec.color)) {
		button.addClass("has-color");
		button.style.setProperty("--quire-button-color", `var(--color-${spec.color})`);
	}
	button.addEventListener("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		void runButton(app, spec, sourcePath);
	});
}

async function runButton(app: App, spec: ButtonSpec, sourcePath: string): Promise<void> {
	if (spec.type === "command") {
		const command = findCommand(app, spec.action);
		if (!command) return void new Notice(`No command named "${spec.action}".`);
		if (!runCommand(app, command.id)) new Notice(`"${command.name}" cannot run here.`);
		return;
	}
	if (spec.type === "link") {
		const action = spec.action.trim();
		if (/^[a-z][a-z0-9+.-]*:/i.test(action)) {
			window.open(action);
			return;
		}
		const link = action.replace(/^\[\[|\]\]$/g, "").split("|")[0];
		await app.workspace.openLinkText(link, sourcePath, false);
		return;
	}
	await createNote(app, spec, sourcePath);
}

async function createNote(app: App, spec: ButtonSpec, sourcePath: string): Promise<void> {
	const title = fillTemplate(spec.noteTitle ?? "Untitled", "").replace(/[\\/:]/g, "-").trim() || "Untitled";
	let content = "";
	if (spec.action.trim()) {
		const link = spec.action.trim().replace(/^\[\[|\]\]$/g, "").split("|")[0];
		const template = app.metadataCache.getFirstLinkpathDest(link, sourcePath) ?? app.vault.getFileByPath(normalizePath(link));
		if (!(template instanceof TFile)) return void new Notice(`No template note "${spec.action}".`);
		content = fillTemplate(await app.vault.read(template), title);
	}
	const folder = app.fileManager.getNewFileParent(sourcePath).path;
	let path = normalizePath(`${folder}/${title}.md`);
	for (let n = 1; app.vault.getAbstractFileByPath(path); n++) path = normalizePath(`${folder}/${title} ${n}.md`);
	const file = await app.vault.create(path, content);
	const pane: PaneType | false = spec.openIn === "split" ? "split" : spec.openIn === "here" ? false : "tab";
	await app.workspace.getLeaf(pane).openFile(file);
}
