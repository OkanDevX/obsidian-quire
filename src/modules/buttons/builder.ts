import { type App, Modal, Setting } from "obsidian";
import { CommandPicker } from "../../core/commands";
import { BUTTON_COLORS, type ButtonSpec, type ButtonType } from "./button-block";

/** Builds a button step by step, so nobody has to learn the code block's syntax. */
export class ButtonBuilderModal extends Modal {
	private spec: ButtonSpec = { name: "", type: "command", action: "", color: null, noteTitle: "", openIn: "tab" };
	private commandName = "";
	private done = false;

	constructor(
		app: App,
		private readonly onDone: (spec: ButtonSpec) => void,
	) {
		super(app);
	}

	/** Called when the modal closes without a button. */
	onCancel?: () => void;

	onOpen(): void {
		this.setTitle("Button");
		this.render();
	}

	onClose(): void {
		this.contentEl.empty();
		if (!this.done) this.onCancel?.();
	}

	private render(): void {
		const el = this.contentEl;
		el.empty();
		const spec = this.spec;

		new Setting(el).setName("Label").addText((t) => {
			t.setPlaceholder("New meeting note").setValue(spec.name).onChange((v) => (spec.name = v));
			window.setTimeout(() => t.inputEl.focus(), 0);
		});

		new Setting(el).setName("When clicked").addDropdown((d) =>
			d
				.addOptions({ command: "Run a command", link: "Open a link or note", note: "Create a note" })
				.setValue(spec.type)
				.onChange((v) => {
					spec.type = v as ButtonType;
					spec.action = "";
					this.commandName = "";
					this.render();
				}),
		);

		if (spec.type === "command") {
			new Setting(el)
				.setName("Command")
				.setDesc(this.commandName || "None chosen yet.")
				.addButton((b) =>
					b.setButtonText(this.commandName ? "Change" : "Choose").onClick(() =>
						new CommandPicker(this.app, (command) => {
							spec.action = command.name;
							this.commandName = command.name;
							this.render();
						}).open(),
					),
				);
		} else if (spec.type === "link") {
			new Setting(el)
				.setName("Link or note")
				.setDesc("A web address, or a note such as [[Projects]].")
				.addText((t) => t.setPlaceholder("https://… or [[Note]]").setValue(spec.action).onChange((v) => (spec.action = v)));
		} else {
			new Setting(el)
				.setName("Note name")
				.setDesc("{{date}} and {{time}} are filled in, for example Meeting {{date}}.")
				.addText((t) => t.setPlaceholder("Untitled").setValue(spec.noteTitle ?? "").onChange((v) => (spec.noteTitle = v)));
			new Setting(el)
				.setName("Template")
				.setDesc("Optional: a note whose text the new note starts with.")
				.addText((t) => t.setPlaceholder("Templates/Meeting").setValue(spec.action).onChange((v) => (spec.action = v)));
			new Setting(el).setName("Open in").addDropdown((d) =>
				d
					.addOptions({ tab: "A new tab", split: "A split beside", here: "This tab" })
					.setValue(spec.openIn ?? "tab")
					.onChange((v) => (spec.openIn = v as ButtonSpec["openIn"])),
			);
		}

		new Setting(el).setName("Color").addDropdown((d) => {
			d.addOption("", "Default");
			for (const c of BUTTON_COLORS) d.addOption(c, c === "accent" ? "Accent" : c.charAt(0).toUpperCase() + c.slice(1));
			d.setValue(spec.color ?? "").onChange((v) => (spec.color = v || null));
		});

		const error = el.createDiv({ cls: "mod-warning quire-prompt-error" });
		error.hide();
		new Setting(el).addButton((b) =>
			b
				.setButtonText("Insert button")
				.setCta()
				.onClick(() => {
					const problem = this.problem();
					if (problem) {
						error.setText(problem);
						error.show();
						return;
					}
					this.done = true;
					this.close();
					this.onDone({ ...spec, name: spec.name.trim() || "Button" });
				}),
		);
	}

	private problem(): string | null {
		const { spec } = this;
		if (spec.type === "command" && !spec.action) return "Choose a command.";
		if (spec.type === "link" && !spec.action.trim()) return "Enter a link or a note.";
		return null;
	}
}
