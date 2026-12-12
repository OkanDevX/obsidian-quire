/**
 * Picker for the media items of the slash menu: a file from the vault, a file
 * uploaded from the computer, or (for images) a web address. Built on
 * Obsidian's own fuzzy picker, the one the quick switcher uses.
 */

import { type App, FuzzySuggestModal, type FuzzyMatch, setIcon, type TFile } from "obsidian";
import { saveAttachment } from "../../page/upload";
import { normalizeUrl, PromptModal } from "./prompt-modal";

export type MediaKind = "image" | "video" | "audio" | "pdf" | "file" | "canvas";

interface MediaSpec {
	/** What the picker calls one such file. */
	noun: string;
	/** File extensions offered from the vault; null for any file that is not a note. */
	extensions: string[] | null;
	/** Value of the upload chooser's `accept`; null when uploads make no sense. */
	accept: string | null;
	/** Whether a web address can stand in for a vault file. */
	allowLink: boolean;
}

export const MEDIA: Record<MediaKind, MediaSpec> = {
	image: { noun: "image", extensions: ["png", "jpg", "jpeg", "gif", "bmp", "svg", "webp", "avif"], accept: "image/*", allowLink: true },
	video: { noun: "video", extensions: ["mp4", "webm", "ogv", "mov", "mkv"], accept: "video/*", allowLink: false },
	audio: { noun: "audio file", extensions: ["mp3", "wav", "m4a", "ogg", "3gp", "flac"], accept: "audio/*", allowLink: false },
	pdf: { noun: "PDF", extensions: ["pdf"], accept: "application/pdf", allowLink: false },
	file: { noun: "file", extensions: null, accept: "", allowLink: false },
	canvas: { noun: "canvas", extensions: ["canvas"], accept: null, allowLink: false },
};

/** What was picked: a vault file, or a web address. */
export type MediaChoice = { file: TFile } | { url: string };

type Entry = { kind: "upload" } | { kind: "link" } | { kind: "file"; file: TFile };

export class MediaPickerModal extends FuzzySuggestModal<Entry> {
	private readonly spec: MediaSpec;
	private chosen = false;

	constructor(
		app: App,
		kind: MediaKind,
		private readonly notePath: string,
		private readonly onChoose: (choice: MediaChoice) => void,
	) {
		super(app);
		this.spec = MEDIA[kind];
		this.setPlaceholder(`Find ${article(this.spec.noun)} ${this.spec.noun} in your vault…`);
		this.emptyStateText = `No ${this.spec.noun} in your vault yet.`;
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to insert" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	getItems(): Entry[] {
		const entries: Entry[] = [];
		if (this.spec.accept !== null) entries.push({ kind: "upload" });
		if (this.spec.allowLink) entries.push({ kind: "link" });
		const extensions = this.spec.extensions;
		const files = this.app.vault
			.getFiles()
			.filter((f) => (extensions ? extensions.includes(f.extension.toLowerCase()) : f.extension !== "md"))
			.sort((a, b) => b.stat.mtime - a.stat.mtime);
		for (const file of files) entries.push({ kind: "file", file });
		return entries;
	}

	getItemText(entry: Entry): string {
		if (entry.kind === "upload") return `Upload ${article(this.spec.noun)} ${this.spec.noun} from your computer`;
		if (entry.kind === "link") return `Embed ${article(this.spec.noun)} ${this.spec.noun} from a link`;
		return entry.file.path;
	}

	renderSuggestion(match: FuzzyMatch<Entry>, el: HTMLElement): void {
		const entry = match.item;
		el.addClass("mod-complex");
		const icon = entry.kind === "upload" ? "upload" : entry.kind === "link" ? "link" : null;
		if (icon) setIcon(el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" }), icon);
		const content = el.createDiv({ cls: "suggestion-content" });
		if (entry.kind === "file") {
			content.createDiv({ cls: "suggestion-title", text: entry.file.name });
			if (entry.file.parent && !entry.file.parent.isRoot()) content.createDiv({ cls: "suggestion-note", text: entry.file.parent.path });
		} else {
			content.createDiv({ cls: "suggestion-title", text: this.getItemText(entry) });
		}
	}

	onChooseItem(entry: Entry): void {
		this.chosen = true;
		if (entry.kind === "file") this.onChoose({ file: entry.file });
		else if (entry.kind === "upload") this.upload();
		else this.askForLink();
	}

	onClose(): void {
		super.onClose();
		// The modal closes before onChooseItem runs, so wait a moment to know whether something was picked.
		window.setTimeout(() => {
			if (!this.chosen) this.onCancel?.();
		}, 0);
	}

	/** Called when the picker closes without a choice. */
	onCancel?: () => void;

	private upload(): void {
		const input = createEl("input", { attr: { type: "file" } });
		if (this.spec.accept) input.accept = this.spec.accept;
		input.addEventListener("change", async () => {
			const f = input.files?.[0];
			if (!f) return;
			const saved = await saveAttachment(this.app, f, this.notePath, capitalize(this.spec.noun));
			if (saved) this.onChoose({ file: saved });
		});
		input.click();
	}

	private askForLink(): void {
		new PromptModal(
			this.app,
			{
				title: `Embed ${article(this.spec.noun)} ${this.spec.noun}`,
				label: "Link",
				placeholder: "https://…",
				button: "Embed",
				validate: (v) => (normalizeUrl(v) ? null : "That is not a web address."),
			},
			(v) => this.onChoose({ url: normalizeUrl(v) ?? v }),
		).open();
	}
}

function article(noun: string): string {
	return /^[aeiou]/i.test(noun) && noun !== "PDF" ? "an" : "a";
}

function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
