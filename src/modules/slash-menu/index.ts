import type { Extension } from "@codemirror/state";
import type { SettingDefinitionItem } from "obsidian";
import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";
import { emptyLineHint } from "./empty-line-hint";

/**
 * Type `/` to insert a block or change the current one. The menu itself is
 * registered once by the plugin (Obsidian has no way to unregister an editor
 * suggest) and stays quiet while this module is off.
 */
export class SlashMenuModule extends QuireModule {
	readonly id = "slash-menu" as const;
	readonly name = "Slash menu";
	readonly description = "Type / at the start of a line or after a space to insert a block or change the current one.";
	readonly category = "writing" as const;
	readonly conflicts: Conflict[] = [
		BLOCKWISE,
		{ id: "slash-command", name: "Slash commands", core: true },
		{ id: "slash-commander", name: "Slash Commander" },
	];

	editorExtensions(): Extension[] {
		return [emptyLineHint(() => this.plugin.data.slashMenu.emptyLineHint)];
	}

	settingItems(): SettingDefinitionItem[] {
		return [
			{
				type: "group",
				heading: "Options",
				items: [
					{
						name: "Hint on empty lines",
						desc: "Show a faint \"Type / to insert a block\" on the empty line the cursor is on. It is not written into the note.",
						control: { type: "toggle", key: "slashMenu.emptyLineHint" },
					},
					{
						name: "Date format",
						desc: "Format of the date inserted by the \"Today\" item, in Moment.js syntax.",
						control: { type: "text", key: "slashMenu.dateFormat", placeholder: "YYYY-MM-DD" },
					},
				],
			},
		];
	}
}
