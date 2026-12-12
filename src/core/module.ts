/**
 * A module is one feature of Quire that the user can turn on and off.
 *
 * Modules are components: while one is on it is a child of the plugin, so the
 * events, intervals and commands it registers are removed when it is turned
 * off, without reloading Obsidian.
 */

import type { Extension } from "@codemirror/state";
import { type Command, Component, type SettingDefinitionItem } from "obsidian";
import type QuirePlugin from "../main";
import type { ModuleId } from "./data";

export type Category = "writing" | "formatting" | "page" | "files";

export const CATEGORIES: { id: Category; name: string }[] = [
	{ id: "writing", name: "Writing" },
	{ id: "formatting", name: "Formatting" },
	{ id: "page", name: "Page" },
	{ id: "files", name: "Workspace" },
];

/** Another plugin that does the same job as a module. */
export interface Conflict {
	id: string;
	name: string;
	/** A core plugin of Obsidian rather than a community plugin. */
	core?: boolean;
}

export abstract class QuireModule extends Component {
	abstract readonly id: ModuleId;
	abstract readonly name: string;
	abstract readonly description: string;
	abstract readonly category: Category;
	/** Works only on desktop for now. */
	readonly desktopOnly: boolean = false;
	readonly conflicts: Conflict[] = [];

	constructor(protected readonly plugin: QuirePlugin) {
		super();
	}

	get app() {
		return this.plugin.app;
	}

	/** CodeMirror extensions while the module is on, built again whenever a setting changes. */
	editorExtensions(): Extension[] {
		return [];
	}

	/** Called after any setting changed and was saved, while the module is on. */
	onSettingsChanged(): void {}

	/** Settings shown on the module's page, under its on/off switch. */
	settingItems(): SettingDefinitionItem[] {
		return [];
	}

	/** Registers a command that exists only while the module is on. */
	protected addCommand(command: Command): void {
		// Obsidian prefixes `command.id` with the plugin id in place, but
		// removeCommand wants the id without it.
		const id = command.id;
		this.plugin.addCommand(command);
		this.register(() => this.plugin.removeCommand(id));
	}
}
