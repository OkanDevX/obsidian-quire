import { describeShortcuts, type ShortcutGroup } from "../editor/keymap";

/** A setting description followed by the list of shortcuts in `group`. */
export function shortcutDescription(text: string, group: ShortcutGroup): DocumentFragment {
	const fragment = createFragment();
	fragment.appendText(text);
	const list = fragment.createEl("ul", { cls: "quire-shortcut-list" });
	for (const { keys, label } of describeShortcuts(group)) {
		const li = list.createEl("li");
		li.createEl("kbd", { text: keys });
		li.appendText(` ${label}`);
	}
	return fragment;
}
