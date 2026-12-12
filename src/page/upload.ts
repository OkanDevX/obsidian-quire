import { type App, Notice, setIcon, type TFile } from "obsidian";

/** A drop zone that also opens a file chooser when clicked. */
export function renderDropZone(parent: HTMLElement, onFile: (file: File) => void): HTMLElement {
	const zone = parent.createDiv({ cls: "quire-drop" });
	setIcon(zone.createDiv({ cls: "quire-drop-icon" }), "image-up");
	zone.createDiv({ cls: "quire-drop-title", text: "Drop an image here" });
	zone.createDiv({ cls: "quire-drop-note", text: "or click to choose a file, or paste one with Ctrl+V" });
	const input = zone.createEl("input", { attr: { type: "file", accept: "image/*" } });
	input.hide();

	zone.addEventListener("click", () => input.click());
	input.addEventListener("change", () => {
		const f = input.files?.[0];
		if (f) onFile(f);
	});
	zone.addEventListener("dragover", (e) => {
		e.preventDefault();
		zone.addClass("is-over");
	});
	zone.addEventListener("dragleave", () => zone.removeClass("is-over"));
	zone.addEventListener("drop", (e) => {
		e.preventDefault();
		zone.removeClass("is-over");
		const f = e.dataTransfer?.files?.[0];
		if (f) onFile(f);
	});
	parent.createDiv({
		cls: "quire-hint-text",
		text: "The image is saved to your vault where Obsidian keeps attachments (Settings → Files and links).",
	});
	return zone;
}

/** The image in a paste event, if there is one. */
export function pastedImage(e: ClipboardEvent): File | null {
	const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.kind === "file" && i.type.startsWith("image/"));
	return item?.getAsFile() ?? null;
}

/**
 * Saves an image where Obsidian keeps attachments for the note.
 * Pasted images have no useful name, so they get `<prefix> <date>`.
 */
export async function saveImage(app: App, f: File, notePath: string, prefix: string): Promise<TFile | null> {
	if (!f.type.startsWith("image/")) {
		new Notice("That file is not an image.");
		return null;
	}
	return saveAttachment(app, f, notePath, prefix);
}

/** Saves any file where Obsidian keeps attachments for the note. */
export async function saveAttachment(app: App, f: File, notePath: string, prefix: string): Promise<TFile | null> {
	const ext = f.type.split("/")[1]?.replace("jpeg", "jpg").replace("svg+xml", "svg") || "bin";
	const base = f.name && f.name !== "image.png" ? f.name : `${prefix} ${window.moment().format("YYYY-MM-DD HHmmss")}.${ext}`;
	const name = base.replace(/[\\/:*?"<>|#^[\]]/g, "-");
	try {
		const path = await app.fileManager.getAvailablePathForAttachment(name, notePath);
		return await app.vault.createBinary(path, await f.arrayBuffer());
	} catch (err) {
		console.error("Quire: could not save the file", err);
		new Notice("Could not save the file to the vault.");
		return null;
	}
}
