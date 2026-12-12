# Changelog

## 0.6.1

- **Fixed:** <kbd>Ctrl</kbd>+<kbd>X</kbd> did not cut selected text while the Block selection module was on. Its shortcut for cutting selected blocks blocked the key's normal action even when no blocks were selected. Now it only acts on a block selection, and cuts text as usual otherwise.

## 0.6.0

- **New module: Block selection.** Drag from the margin to select several blocks with a rectangle, as in Notion, or press <kbd>Esc</kbd> to select the block under the cursor. Selected blocks are highlighted one by one, and:
  - the `⋮⋮` handle of any of them drags them all, and its menu (Turn into, Color, Duplicate, Move, Delete, Zoom in) acts on all of them;
  - <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>X</kbd> copy or cut them as Markdown, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> duplicates them, <kbd>Tab</kbd>/<kbd>Shift</kbd>+<kbd>Tab</kbd> indent them, <kbd>Backspace</kbd> deletes them;
  - <kbd>↑</kbd>/<kbd>↓</kbd> move the selection, <kbd>Shift</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> and <kbd>Shift</kbd>-click extend it, <kbd>Esc</kbd> or <kbd>Enter</kbd> end it.
- The selection toolbar stays hidden while blocks are selected, and the block handles stay visible.

## 0.5.1

- **Tables:** the block handles (`+` and `⋮⋮`) and the *Type / to insert a block* hint no longer show inside table cells, where Obsidian edits each cell in an editor of its own. The table itself still has its handles, as one block.
- **Slash menu in a table cell** offers only what fits in a cell: links, embeds, links to headings and blocks, comments, the date and time, tags, inline math and your pinned commands. Headings, lists and other blocks, which a Markdown table cannot hold, are left out there.

## 0.5.0

- **New module: Columns.** `/2 columns` and `/3 columns` put blocks side by side. Columns are callouts (`> [!columns]` with `> > [!column]` inside), so notes stay readable without Quire and links inside them count; `> > [!column|60]` sets a width in percent. The layout is CSS on Obsidian's own callouts, the same in Live Preview and Reading view, and columns stack in narrow panes.
- **New module: Buttons.** `/button` opens a small form for a button that runs a command, opens a link or note, or creates a note from a template. Stored as a `quire-button` code block with the Buttons plugin's keys.
- **New module: Pinned commands.** Put any command in the selection toolbar, the slash menu (*Your commands*), the editor's right-click menu or the note header; reorder them and change their icons in the settings.
- The slash menu ranks items whose name contains a word that starts with what you typed above items that only match an alias, so `/col` finds the columns first.
- The settings category *Files* is now *Workspace*.

## 0.4.0

- **New module: Outliner.** It replaces the Outliner and Zoom plugins, and the settings warn when either is also on.
  - **Zoom into a block:** <kbd>Ctrl</kbd>+<kbd>.</kbd> shows only the list item under the cursor with its nested items, or a heading with its section. A breadcrumb leads back out, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>.</kbd> zooms out one level, and a click on a bullet or *Zoom in* in the block menu zooms in too. Nothing is written to the note.
  - **Smart select all:** <kbd>Ctrl</kbd>+<kbd>A</kbd> selects the line's text, then the block with its nested items, then the whole note.
  - **Keep the cursor after bullets:** the cursor never lands before a list item's bullet or checkbox.
- The block handles (`+` and `⋮⋮`) hide while text is selected, where the selection toolbar is shown, so they no longer sit on top of the selection's highlight.

## 0.3.1

- **The icon picker is much faster.** The Emoji and Icons tabs now draw only the rows in view instead of every one of about 1,900 emoji or icons, so the picker opens, searches and scrolls without stutter. Opening the Emoji tab went from about 60 ms to 12 ms of work, and it keeps about 200 elements in the page instead of 1,600.

## 0.3.0

- **New module: File icons.** Icons for notes, folders and other files in the file explorer, in tabs and in front of links (Live Preview and Reading view). It replaces Iconize, and the settings warn when Iconize is also on.
  - A note's icon is its page icon (`icon` in the frontmatter). Folders and other files keep theirs in Quire's settings, and keep them when renamed or moved.
  - **Folder rules** give every note in a folder an icon, unless the note has its own.
  - **Import from Iconize** copies Lucide icons and emoji.
  - *Add icon* / *Change icon* in the file explorer's menu, and the command **Change icon of the current file**.
- The icon picker now works for any file or folder, not only a note's page icon.
- Settings have a new **Files** category.

## 0.2.0

- **The slash menu shows everything a note can hold.** With nothing typed, it lists 38 items under category headings: basic blocks, media, notes and links, advanced blocks and inline items. New items: Image, Video, Audio, PDF, File, Web embed, Web bookmark, New note, Link to heading, Link to block, Canvas, Mermaid diagram, Base, Search results, Comment, Now, Tag, Inline math and Footnote. Template, Excalidraw drawing and Dataview query appear when their plugin is on, and a callout of every type is found by typing its name, for example `/warn`.
- **Media picker.** Image, Video, Audio, PDF, File and Canvas open a picker with the matching files in the vault, newest first, and a choice to upload one from the computer (and, for images, to embed a web link).
- **The slash menu is drawn with Obsidian's own suggestion style**, like link and tag suggestions, so it follows the theme. Items show their Markdown on the right, as Notion shows its shortcuts.
- Where Obsidian has a command for an item (footnote, comment, tag, inline math, template), the item runs it.
- **One button for colors and highlights.** The selection toolbar's highlight and color buttons are now one *A* button. Its menu has *Last used* at the top, then text colors, then backgrounds: *No background*, *Highlight* (Obsidian's plain `==highlight==`) and the six colors. The block menu's *Color* uses the same menu.
- New command: **Apply last used color**.

## 0.1.0

First release of Quire. It brings Blockwise 0.4.1 and Canopy 0.2.0 together in one plugin, with the same features.

- **Modules.** Every part is a module that can be turned on and off in the settings, and the change applies at once: Slash menu, Block handles, Block actions, Formatting, Selection toolbar, Colors, Covers and Page icons. A module's commands, menus and editor features disappear while it is off.
- **Settings built from Obsidian's own setting pages.** Modules are listed by category. Each opens a page with its switch and options, and all of them show up in Obsidian's settings search.
- **Overlap warnings.** When another plugin that does the same job is on (for example Editing Toolbar, Highlightr, Pixel Banner, or Obsidian's core Slash commands), the module is marked with a warning, and its page offers a button that turns the other plugin off.
- **Moving from Blockwise and Canopy.** On first run Quire copies their settings, and its settings page shows a warning with a button for each one that is still on. Notes need no changes.
- With the slash menu off, the `+` handle adds an empty line instead of typing `/`.
