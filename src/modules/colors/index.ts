import { BLOCKWISE } from "../../core/conflicts";
import { type Conflict, QuireModule } from "../../core/module";

/**
 * Text and background colors. The colors live in the menus of the selection
 * toolbar and the block handles, which ask whether this module is on.
 */
export class ColorsModule extends QuireModule {
	readonly id = "colors" as const;
	readonly name = "Colors";
	readonly description =
		"Text and background colors in the selection toolbar and the block menu. Colors follow your theme, in light and dark mode.";
	readonly category = "formatting" as const;
	readonly conflicts: Conflict[] = [
		BLOCKWISE,
		{ id: "highlightr-plugin", name: "Highlightr" },
		{ id: "highlightr-plus", name: "Highlightr Plus" },
	];
}
