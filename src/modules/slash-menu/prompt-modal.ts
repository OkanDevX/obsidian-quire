import { type App, Modal, Setting } from "obsidian";

export interface PromptOptions {
	title: string;
	label: string;
	placeholder?: string;
	button: string;
	/** Returns an error to show, or nothing when the value is fine. */
	validate?: (value: string) => string | null;
}

/** Asks for one line of text, such as a link or a note name. Built from Obsidian's own modal and setting rows. */
export class PromptModal extends Modal {
	private value = "";
	private submitted = false;

	constructor(
		app: App,
		private readonly options: PromptOptions,
		private readonly onSubmit: (value: string) => void,
	) {
		super(app);
	}

	onOpen(): void {
		const { options } = this;
		this.setTitle(options.title);
		const error = this.contentEl.createDiv({ cls: "mod-warning quire-prompt-error" });
		error.hide();

		const submit = () => {
			const value = this.value.trim();
			const problem = value ? (options.validate?.(value) ?? null) : "Enter a value first.";
			if (problem) {
				error.setText(problem);
				error.show();
				return;
			}
			this.submitted = true;
			this.close();
			this.onSubmit(value);
		};

		new Setting(this.contentEl).setName(options.label).addText((text) => {
			text.setPlaceholder(options.placeholder ?? "").onChange((v) => (this.value = v));
			text.inputEl.addEventListener("keydown", (e) => {
				if (e.key === "Enter" && !e.isComposing) {
					e.preventDefault();
					submit();
				}
			});
			window.setTimeout(() => text.inputEl.focus(), 0);
		});
		this.contentEl.appendChild(error);

		new Setting(this.contentEl).addButton((b) => b.setButtonText(options.button).setCta().onClick(submit));
	}

	onClose(): void {
		this.contentEl.empty();
		if (!this.submitted) this.onCancel?.();
	}

	/** Called when the modal closes without a value. */
	onCancel?: () => void;
}

/** A web address, with `https://` added when it has no scheme. */
export function normalizeUrl(value: string): string | null {
	const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
	try {
		const url = new URL(withScheme);
		return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
	} catch {
		return null;
	}
}
