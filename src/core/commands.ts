/**
 * Obsidian's command registry, which it leaves out of its type definitions:
 * listing commands, finding one by id or name, running one, and a picker.
 */

import { type App, type Command, FuzzySuggestModal, type FuzzyMatch, setIcon } from "obsidian";

interface CommandRegistry {
	commands?: Record<string, Command>;
	listCommands?(): Command[];
	executeCommandById?(id: string): boolean;
}

function registry(app: App): CommandRegistry {
	return (app as unknown as { commands?: CommandRegistry }).commands ?? {};
}

export function listCommands(app: App): Command[] {
	const r = registry(app);
	return r.listCommands?.() ?? Object.values(r.commands ?? {});
}

/** A command by its id, or by its name as the command palette shows it ("Plugin: Name") or without the prefix. */
export function findCommand(app: App, idOrName: string): Command | null {
	const wanted = idOrName.trim();
	const r = registry(app);
	const byId = r.commands?.[wanted];
	if (byId) return byId;
	const lower = wanted.toLowerCase();
	const all = listCommands(app);
	return (
		all.find((c) => c.name.toLowerCase() === lower) ??
		all.find((c) => c.name.toLowerCase().split(": ").slice(1).join(": ") === lower) ??
		null
	);
}

/** Runs a command. False when it does not exist or cannot run here (for example an editor command outside a note). */
export function runCommand(app: App, id: string): boolean {
	return registry(app).executeCommandById?.(id) ?? false;
}

/** Picks a command from all of Obsidian's, with the same search as the command palette. */
export class CommandPicker extends FuzzySuggestModal<Command> {
	constructor(
		app: App,
		private readonly onChoose: (command: Command) => void,
	) {
		super(app);
		this.setPlaceholder("Choose a command…");
	}

	getItems(): Command[] {
		return listCommands(this.app).sort((a, b) => a.name.localeCompare(b.name));
	}

	getItemText(command: Command): string {
		return command.name;
	}

	renderSuggestion(match: FuzzyMatch<Command>, el: HTMLElement): void {
		el.addClass("mod-complex");
		const icon = el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" });
		setIcon(icon, match.item.icon ?? "terminal-square");
		el.createDiv({ cls: "suggestion-content" }).createDiv({ cls: "suggestion-title", text: match.item.name });
	}

	onChooseItem(command: Command): void {
		this.onChoose(command);
	}
}
