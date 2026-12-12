import { setIcon } from "obsidian";
import type { IconSource } from "../../page/cover-source";

/** A key that changes whenever the drawn icon would. */
export function iconKey(source: IconSource): string {
	return JSON.stringify(source);
}

/** A small icon element, sized by CSS to the text around it. */
export function createIconEl(source: IconSource, cls: string): HTMLElement {
	const el = createSpan({ cls: `quire-small-icon ${cls}` });
	el.dataset.quireIcon = iconKey(source);
	if (source.kind === "text") {
		el.addClass("is-emoji");
		el.setText(source.text);
	} else if (source.kind === "image") {
		el.addClass("is-image");
		el.createEl("img", { attr: { src: source.url, alt: "" } });
	} else {
		el.addClass("is-line");
		setIcon(el, source.id);
		if (source.color) el.style.color = source.color;
	}
	return el;
}
