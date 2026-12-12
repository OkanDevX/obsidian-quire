# Quire

An [Obsidian](https://obsidian.md) plugin that brings **Notion-style editing** to your notes in one place: a slash menu, `+` and `⋮⋮` block handles with drag and drop, a selection toolbar, text and background colors, covers and page icons.

Getting this in Obsidian usually means installing, configuring and learning a separate plugin for each part, each with its own settings and its own look. Quire puts these parts together. They share one settings page and work together, and **each one can be turned off** when you prefer another plugin for that job.

Quire's menus, pickers and settings are built from Obsidian's own components, so they follow your theme. Notes stay plain Markdown and frontmatter, so they read the same in any editor and with Quire turned off.

![Slash menu: type / to pick a block](docs/slash-menu.png)

> **Status:** early development (0.x). Quire is not in Obsidian's community plugin directory yet; install it manually or with BRAT (see [Installation](#installation)). Quire continues two earlier plugins by the same author, Blockwise and Canopy; see [Coming from Blockwise or Canopy](#coming-from-blockwise-or-canopy).

## Modules

Each part of Quire is a module. Open *Settings → Quire*, pick a module, and switch it on or off. The change applies at once, without restarting Obsidian.

| Module | What it does | Instead of |
| --- | --- | --- |
| **Writing** | | |
| [Slash menu](#slash-menu) | Type `/` or click `+` to insert anything a note can hold: blocks, media, links, tables, diagrams… | Obsidian's core *Slash commands* plugin, Slash Commander |
| [Block handles](#block-handles) | `+` and `⋮⋮` next to the block under the mouse; drag `⋮⋮` to move the block (desktop) | |
| [Block actions](#turn-into) | Turn into, insert, duplicate and move blocks, with commands and shortcuts | |
| [Block selection](#block-selection) | Select several blocks with the mouse or Esc, then move, change, copy or delete them together (desktop) | |
| [Outliner](#outliner) | Zoom into a list item or heading, smart select all, a cursor that stays after bullets | Outliner, Zoom |
| **Formatting** | | |
| Formatting | Underline, plus shortcuts for highlight and strikethrough | |
| [Selection toolbar](#selection-toolbar) | A toolbar above selected text (desktop) | Editing Toolbar, cMenu |
| [Colors](#colors) | Text colors, highlights and backgrounds from one menu in the toolbar and the block menu | Highlightr |
| **Page** | | |
| [Covers](#covers-and-page-icons) | A cover image, color or gradient at the top of a note, with a soft fade | Pixel Banner, Banners |
| [Page icons](#covers-and-page-icons) | An emoji, line icon or image above the note's title | |
| [Columns](#columns) | Blocks side by side, stored as callouts | Multi-Column Markdown, Columns |
| [Buttons](#buttons) | Buttons in notes that run a command, open a link or note, or create a note from a template | Buttons |
| **Workspace** | | |
| [File icons](#file-icons) | Icons for notes, folders and files in the file explorer, in tabs and in front of links, with folder rules | Iconize |
| [Pinned commands](#pinned-commands) | Any command in the selection toolbar, the slash menu, the right-click menu or the note header | Commander |

### When another plugin does the same job

If you also use a plugin from the *Instead of* column, both would run at once. Quire notices: the module is marked with a warning in the settings, and its page has a button that turns the other plugin off. Or turn Quire's module off and keep the other plugin.

## Coming from Blockwise or Canopy

Quire includes everything Blockwise and Canopy did.

1. Install Quire and turn it on. The first time it runs, it copies the settings of Blockwise and Canopy, if they are installed.
2. Turn off Blockwise and Canopy. Quire's settings show a button for each while they are still on.

Your notes need no changes: covers and icons use the same frontmatter keys as Canopy, and Markdown is written as before. Commands now start with *Quire:* instead of *Blockwise:* or *Canopy:*, so give them a hotkey again in *Settings → Hotkeys* if you had assigned one.

## Editing

Some of these are new to Obsidian; others already exist in Obsidian and Quire only gives them a keyboard shortcut. The tables below say which is which. Shortcuts are shown for Windows and Linux; see [Keyboard shortcuts](#keyboard-shortcuts) for macOS.

### New editing actions

| Feature | What Quire does | Obsidian without Quire |
| --- | --- | --- |
| [Slash menu](#slash-menu) | Type `/` to see everything a note can hold, by category: blocks, images, video, audio, PDFs, web embeds, links, tables, diagrams, bases, footnotes and more, with icons and search. On an empty line it changes that line; on a line with text it adds the block below. | The core *Slash commands* plugin, off by default, lists every command in the app rather than what you can insert. |
| [Block handles](#block-handles) | Hover over a block, or click an empty line, and `+` and `⋮⋮` appear in the left margin. `+` adds a block below and opens the slash menu. `⋮⋮` opens the block menu (turn into, duplicate, move, delete); drag it to move the block anywhere in the note. | No equivalent. Blocks can only be moved by cutting and pasting, or line by line. |
| [Selection toolbar](#selection-toolbar) | Select text and a toolbar appears above it: block type, bold, italic, underline, strikethrough, inline code, link, and one button for colors and highlights. | No toolbar on desktop. The formatting commands exist, but only in the command palette and the right-click menu. |
| [Text color](#colors) | Colors selected text, or a whole block from the block menu, with the theme's colors. | No text color. |
| [Highlight and background color](#colors) | Highlights selected text, or every line of a block, in the theme's highlight color or one of six colors, from the same menu as text colors. | Obsidian 1.15+ has colored highlights through its *Toggle red highlight*… commands, but no shortcut or menu for them, and nothing to color a whole block. |
| [Turn into](#turn-into) | Changes the block under the cursor to any other type and keeps the text, from one picker, the right-click menu or a shortcut. Works on several lines at once and converts to and from callouts, toggles and code blocks. | Separate commands for headings, lists, to-dos and quotes. Nothing converts a callout or code block back to text, or a paragraph into a toggle. |
| Underline | <kbd>Ctrl</kbd>+<kbd>U</kbd> wraps the selection, or the word at the cursor, in `<u>…</u>`. Press it again to remove it. | No underline at all: Markdown has no underline syntax, and Obsidian has no command for the `<u>` tag it can display. |
| New line below / above | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> opens an empty line below without splitting the current one, wherever the cursor is. Lists, to-dos, numbered lists and quotes continue with the right marker. | No equivalent. <kbd>Enter</kbd> splits the line at the cursor. |
| Duplicate block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> copies the current block below itself: a line, a list item with its nested items, or a whole code block or callout. | No equivalent. |
| Move block | <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> moves the whole block: a list item moves with its nested items, a code block or callout moves as one piece. | *Move line up* / *Move line down* commands move a single line and have no default shortcut. |

### Shortcuts for actions Obsidian already has

Obsidian can already do these through its own commands, but gives them no keyboard shortcut. Quire adds the shortcut; the Markdown it writes is the same.

| Action | Markdown | Obsidian command | Quire shortcut |
| --- | --- | --- | --- |
| Highlight | `==text==` | *Toggle highlight* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> |
| Strikethrough | `~~text~~` | *Toggle strikethrough* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd> |
| Heading 1–3 | `# `, `## `, `### ` | *Set as heading 1–3* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>3</kbd> |
| To-do, bulleted and numbered list | `- [ ] `, `- `, `1. ` | *Toggle checkbox status*, *Toggle bullet list*, *Toggle numbered list* | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>–<kbd>6</kbd> |

### Everything is a command

Every action is also a command in the command palette, so you can give it a different hotkey in *Settings → Hotkeys*, and turn Quire's own shortcuts off in its settings.

## Keyboard shortcuts

All of Quire's shortcuts in one place.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Underline | <kbd>Ctrl</kbd>+<kbd>U</kbd> | <kbd>⌘</kbd><kbd>U</kbd> |
| Highlight | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>H</kbd> |
| Strikethrough | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>X</kbd> |
| New line below | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> | <kbd>⌘</kbd><kbd>↩</kbd> |
| New line above | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>↩</kbd> |
| Duplicate block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> | <kbd>⌘</kbd><kbd>⇧</kbd><kbd>D</kbd> |
| Move block up / down | <kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>↓</kbd> | <kbd>⌥</kbd><kbd>↑</kbd> / <kbd>↓</kbd> |
| Turn into text | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>0</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>0</kbd> |
| Turn into heading 1 / 2 / 3 | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> |
| Turn into to-do list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>4</kbd> |
| Turn into bulleted list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>5</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>5</kbd> |
| Turn into numbered list | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>6</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>6</kbd> |
| Turn into toggle | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>7</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>7</kbd> |
| Turn into code block | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>8</kbd> | <kbd>⌘</kbd><kbd>⌥</kbd><kbd>8</kbd> |

The "turn into" numbers follow Notion's layout.

**Why some keys differ from Notion:** Obsidian's own hotkeys always take priority over plugin shortcuts in the editor, so Quire only uses keys that Obsidian leaves free by default.

- <kbd>Ctrl</kbd>+<kbd>D</kbd> deletes the current line in Obsidian, so duplicate is <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>. If you prefer <kbd>Ctrl</kbd>+<kbd>D</kbd>, remove the hotkey from Obsidian's *Delete paragraph* command and assign it to *Quire: Duplicate block*.
- <kbd>Ctrl</kbd>+<kbd>E</kbd> switches between editing and reading view in Obsidian, so inline code has no default shortcut. Give Obsidian's own *Toggle code* command a hotkey if you want one.
- <kbd>Ctrl</kbd>+<kbd>Enter</kbd> still opens the link under the cursor in a new tab, as in Obsidian. Anywhere else it opens a new line below.

## Slash menu

Type `/` at the start of a line, or after a space, or click `+` next to a block. With nothing typed yet, the menu lists everything you can add to a note, under category headings, so you can see what Obsidian can do without looking it up. Keep typing to filter. <kbd>↑</kbd>/<kbd>↓</kbd> to choose, <kbd>Enter</kbd> to insert, <kbd>Esc</kbd> to close. On an empty line, a faint *Type / to insert a block* reminds you (it is not written into the note, and you can turn it off).

The menu is Obsidian's own suggestion list, the one links and tags use, so it takes on your theme's look. Where Obsidian has its own command for an item, the item runs it, so the result is exactly what Obsidian writes.

| Category | Items | Result |
| --- | --- | --- |
| **Basic blocks** | Text, Heading 1–4, Bulleted list, Numbered list, To-do list, Toggle, Quote, Callout, Divider, Code | The Markdown for that block: `# `, `- `, `1. `, `- [ ] `, `> `, `> [!note]`, `---`, a code fence… |
| **Media** | Image, Video, Audio, PDF, File | A picker with the matching files in your vault (newest first), an *Upload from your computer* choice, and for images a web link. The file is embedded on its own line, `![[photo.png]]`; *File* adds a link. Uploads are saved where Obsidian keeps attachments. |
| | Web embed | `![](https://…)`. YouTube and X (Twitter) links play or show inline. |
| | Web bookmark | `[Page title](https://…)`. Quire reads the page's title for the link text. |
| **Notes and links** | Link to note, Embed note | `[[ ]]`, `![[ ]]`, with Obsidian's note suggestions |
| | New note | Asks for a name, creates the note where Obsidian puts new notes, and links to it |
| | Link to heading, Link to block | `[[# ]]` and `[[^^ ]]`, which open Obsidian's heading and block search |
| | Canvas | A picker for canvas files, embedded |
| | Excalidraw drawing | Creates and embeds a new drawing (only when the Excalidraw plugin is on) |
| **Advanced** | Table | Two-column Markdown table |
| | Math block | `$$ … $$` |
| | Mermaid diagram | A `mermaid` code block with a small flowchart to start from |
| | Base | A `base` code block with a table view (only when the Bases core plugin is on) |
| | Search results | A `query` code block that shows live search results |
| | Dataview query | A `dataview` code block (only when Dataview is on) |
| | Template | Obsidian's template picker (only when the Templates core plugin is on) |
| | Comment | `%% %%`, text only you see while editing |
| **Inline** | Today, Now | Today's date, or the date and time (format in settings) |
| | Tag, Inline math, Footnote | `#`, `$ $`, and a numbered footnote with its definition at the end of the note |
| **Callouts** | Note, Abstract, Info, To-do, Tip, Success, Question, Warning, Failure, Danger, Bug, Example, Quote | A callout of that type. These appear when you type, for example `/warn`, so the full list stays short. |

Choosing a block type on an **empty line** changes that line, like in Notion. On a line **with text**, the new block opens on the line below, so nothing you wrote is lost. Inside a callout, the new line stays inside the callout.

The slash menu stays out of the way in code blocks, in frontmatter and in the middle of words and paths such as `a/b`. In a table cell it offers only inline items (links, embeds, comments, date and time, tags, inline math), since a Markdown table cell cannot hold headings, lists or other blocks.

## Turn into

Run **Turn into…** from the command palette or the editor's right-click menu, pick a type, and the block under the cursor (or every block in the selection) changes. You can also use the shortcuts above or the separate *Turn into heading 1*, *Turn into to-do list*… commands.

How blocks are converted:

| From | To | Result |
| --- | --- | --- |
| Paragraph, heading, list item, to-do | Any line type | Only the line's marker changes. List indentation is kept. |
| Several selected lines | Numbered list | Numbered `1.`, `2.`, `3.` … |
| Anything | Callout | Wrapped in `> [!note]`, each line quoted |
| Anything | Toggle | The first line becomes the title of a collapsed callout, the rest its content |
| Anything | Code | Wrapped in a ```` ``` ```` fence |
| Code block | Anything | The fences are removed and every line converted |
| Callout's first line, or a quote | Any type | The whole callout or quote is unwrapped and converted |
| A line inside a callout | Line types | Only that line changes; it stays inside the callout |

## Block handles

Move the mouse over a block and two buttons appear in the left margin, next to Obsidian's fold arrow:

![The block menu opened from the ⋮⋮ handle, with the Turn into submenu](docs/block-menu.png)

- **`+`** adds an empty line below the block and opens the [slash menu](#slash-menu). <kbd>Alt</kbd>-click adds it above.
- **`⋮⋮`** opens the block menu when you click it: *Turn into*, *Color*, *Duplicate*, *Move up*, *Move down* and *Delete*.
- **Drag `⋮⋮`** to move the block. A line shows where it will land; scroll by dragging near the top or bottom edge.

![Dragging a to-do by its handle: a line shows where it will land](docs/drag-and-drop.png)

Click an empty line and the handles appear there too, as in Notion: `+` opens the slash menu right on that line.

![An empty line with its handles and the slash menu hint](docs/empty-line.png)

A block is a paragraph, a heading, a list item with its nested items, a whole callout, quote, code block or table. The handles hide while you type and come back when you move the mouse.

In a narrow pane, where Obsidian leaves little room left of the text, Quire widens the left margin just enough for the handles so they never cover your text.

## Block selection

Select whole blocks, as in Notion, and act on all of them at once.

- **With the mouse:** press in the margin beside the text, or in the empty space below the note, and drag. A rectangle selects every block it touches. Pressing inside the text still selects text, and a click in the margin without dragging puts the cursor on the nearest line, as before.
- **With the keyboard:** <kbd>Esc</kbd> selects the block the cursor is in. <kbd>↑</kbd>/<kbd>↓</kbd> move the selection to the block above or below, <kbd>Shift</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> grow or shrink it, and <kbd>Shift</kbd>-click extends it to the clicked block.

Each selected block is highlighted in your theme's selection color. A list item comes with its nested items, and a callout, table or code block is one block. Then:

| Do | How |
| --- | --- |
| Move them | Drag the `⋮⋮` handle of any selected block |
| Turn into, color, duplicate, move up or down, delete | The `⋮⋮` block menu, which acts on every selected block |
| Copy, cut | <kbd>Ctrl</kbd>+<kbd>C</kbd>, <kbd>Ctrl</kbd>+<kbd>X</kbd>, as Markdown |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> (the copy stays selected) |
| Indent, outdent | <kbd>Tab</kbd>, <kbd>Shift</kbd>+<kbd>Tab</kbd> |
| Delete | <kbd>Backspace</kbd> or <kbd>Delete</kbd> |
| Stop selecting | <kbd>Esc</kbd>, <kbd>Enter</kbd> or a click in the text |

Typing a letter while blocks are selected does nothing, so it never replaces them. The selected blocks are the editor's own selection underneath, which is why copy and the block menu work on them; for the same reason Live Preview shows the Markdown of the selected lines, such as list dashes. Block selection is for the desktop, and *Esc selects the current block* can be turned off in the module's settings (it is off in Vim mode).

## Outliner

The **Outliner** module adds what outliner apps are good at. Obsidian already folds lists and draws indentation guides, and [Block actions](#turn-into) moves a list item together with its nested items; this module adds the rest.

- **Zoom into a block.** <kbd>Ctrl</kbd>+<kbd>.</kbd> (<kbd>⌘</kbd><kbd>.</kbd>) shows only the list item under the cursor with its nested items, or a heading with its section, and hides the rest of the note. A breadcrumb above it shows where you are: click a step to zoom out to it, or the note's name to see the whole note again. <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>.</kbd> zooms out one level. You can also click a list item's bullet, or pick *Zoom in* from the block menu (`⋮⋮`). While zoomed in, the cursor stays inside the block, and what you add to it stays in view. Nothing is written to the note, and opening another note ends the zoom.
- **Smart select all.** <kbd>Ctrl</kbd>+<kbd>A</kbd> first selects the text of the line (without its bullet or heading marks), then the whole block with its nested items, then the whole note, as in Notion.
- **Keep the cursor after bullets.** Clicks and <kbd>Home</kbd> put the cursor at the start of a list item's text, never before its bullet or checkbox; <kbd>←</kbd> at the start of the text goes to the end of the line above.

Each of these can be turned off on its own in the module's settings. The zoom commands are in the command palette, so you can give them other hotkeys.

## Selection toolbar

Select text with the mouse or the keyboard and a toolbar appears above it:

![The selection toolbar, with a tooltip showing the strikethrough shortcut](docs/selection-toolbar.png)

- **Block type** (for example *Text* ▾): change the block with the same choices as *Turn into*.
- **Bold, italic, strikethrough, inline code, link:** run Obsidian's own formatting commands, so the result is exactly what Obsidian writes. A button is highlighted when the selection already has that format.
- **Underline:** Quire's `<u>…</u>` underline.
- **Color** (the underlined *A*): one menu for text colors, highlights and background [colors](#colors). It is highlighted when the selection is. With the Colors module off, a plain highlight button takes its place.

Hover over a button to see its keyboard shortcut. The tooltip shows the hotkey that is really assigned: yours from *Settings → Hotkeys*, Obsidian's default, or Quire's own.

The toolbar stays hidden inside code blocks and while you are still dragging to select.

Block handles and the selection toolbar are desktop only: on phones and tablets, Obsidian has its own toolbar.

## Colors

Pick a color from the *A* button in the [selection toolbar](#selection-toolbar), or from *Color* in the [block menu](#block-handles) to color every line of a block. Both open the same menu, Obsidian's own, so it takes on your theme's look:

- **Last used:** the color you picked last, at the top, to apply it again in one click. *Apply last used color* is also a command, so you can give it a hotkey.
- **Text color:** *Default* removes the color.
- **Background:** *No background* removes it; *Highlight* is Obsidian's normal `==highlight==` in your theme's color; the six colors are Obsidian's colored highlights.

![The color menu: text colors and background colors](docs/colors.png)

| | Colors | Stored as |
| --- | --- | --- |
| **Text color** | Gray, red, orange, yellow, green, cyan, blue, purple, pink | `<span style="color: var(--color-red)">text</span>` |
| **Background** | Highlight, red, orange, yellow, green, blue, purple | `==text==` and `==🔴text==`, Obsidian's own highlights. On underlined or colored text: `<span style="background-color: var(--highlight-background-red)">` |

Text colors use the theme's color variables, so they adapt to light and dark themes. Without Obsidian (on GitHub, for example) the text shows in its normal color. Background colors need Obsidian 1.15 or later; on older versions only text colors are offered.

Obsidian's live preview does not draw a highlight around HTML such as `<u>…</u>` or a colored span, so on such text Quire uses a span with the same theme color instead. Underline, text color and background then combine in any order.

Code blocks and tables are not colored.

## Covers and page icons

The **Covers** and **Page icons** modules put a cover and an icon at the top of a note, controlled from a small panel on the cover itself. Each can be turned off on its own.

- **Covers from anywhere.** Pick a built-in gradient or color, an image from your vault, an image you upload (drop a file, choose one or paste with <kbd>Ctrl</kbd>+<kbd>V</kbd>), or a link to a web image.
- **Soft fade.** The bottom of the cover blends into the page. It works with any theme, light or dark, because the image fades out instead of being painted over with a color. Set the fade size, strength and curve (smooth or linear) in the settings, or per note from the Adjust panel.
- **Reposition.** Click *Reposition* and drag the image up or down to pick what shows. <kbd>Enter</kbd> saves, <kbd>Esc</kbd> cancels.
- **Adjust per note.** The *Adjust* panel changes the height and fade of one note's cover. *Use defaults* goes back to the global settings.
- **Page icon.** An icon overlaps the bottom of the cover like in Notion; click it to change it. The icon picker has three tabs:
  - **Emoji:** every standard emoji (about 1,900), in categories, with search by name and keyword, a skin tone choice, a Recent row and a Random button. On Windows, country flags are left out because Windows cannot draw them.
  - **Icons:** the 1,900+ line icons Obsidian itself uses (Lucide), in ten theme colors that suit light and dark mode.
  - **Upload:** your own image: drop it, choose it or paste it.
- **Add buttons on hover.** Hover over the top of a note without a cover to see *Add icon* and *Add cover*. They float above the note, so notes don't move down.
- **Two styles.** *Full width* runs edge to edge; *Inset* leaves a small margin and rounds the corners.
- **Clean Properties.** The cover and icon keys are hidden in the Properties view, and a note whose only properties are these shows no Properties box at all. Turn this off in the settings if you want to see them.
- Works in Live Preview and Reading view (and Source mode if you turn it on), on desktop and mobile.

### How a cover is stored

Quire writes plain frontmatter, so your notes stay readable without the plugin:

```yaml
---
banner: "[[Pictures/mountains.jpg]]"
banner_y: 30        # vertical focus, 0 = top, 100 = bottom (default 50)
banner_height: 320  # optional, overrides the default height
banner_fade: 60     # optional, overrides the default fade size (0 = no fade)
icon: 🏔️          # or lucide:rocket, or "[[logo.png]]"
icon_color: blue  # optional, for lucide icons
---
```

`banner` accepts:

| Value | Example |
| --- | --- |
| A link to a vault image (kept up to date when you rename it) | `"[[mountains.jpg]]"` |
| A vault path | `Pictures/mountains.jpg` |
| A web or data URL | `https://example.com/photo.jpg` |
| A built-in gradient or color | `preset:aurora`, `preset:sand` |
| Any CSS color or gradient | `"#c9dccb"`, `"linear-gradient(135deg, #a1c4fd, #c2e9fb)"` |

`icon` accepts an emoji, a line icon as `lucide:<name>` (any name from [lucide.dev](https://lucide.dev/icons) that your Obsidian version includes), a link to a vault image, or an image URL. `icon_color` colors line icons: `gray`, `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `pink`, or a hex color such as `"#e03e3e"`. Other plugins (such as Iconize) also use `icon` for icon names like `LiBox`; Quire ignores those, so they never show up as text.

### Commands

- **Add or change cover**
- **Remove cover**
- **Reposition cover**
- **Add or change icon**
- **Remove icon**

*Add cover* and *Add icon* are also in a note's file menu (right-click the tab or the file).

## Columns

Type `/2 columns` or `/3 columns` (or run *Insert 2 columns*) to put blocks side by side. Columns are stored as callouts, so a note stays readable anywhere, and links inside them show up in backlinks and the graph and follow renames, which links inside a code block would not:

```markdown
> [!columns]
> > [!column]
> > Left
>
> > [!column|60]
> > Right, 60% wide
```

`|60` sets a column's width in percent (10 to 90, in steps of 5); columns without one share the rest. When the pane is narrow, columns stack. The layout is plain CSS on Obsidian's own callouts, so it is the same in Live Preview and Reading view; to edit a column, click into it and Obsidian shows its Markdown. Without Quire, or with the module off, the columns show as nested callouts.

## Buttons

Type `/button` (or run *Insert button*) and a small form builds a button: its label, what it does and its color. It is stored as a `quire-button` code block:

````markdown
```quire-button
name New meeting note
type note(Meeting {{date}}, tab)
action Templates/Meeting
color blue
```
````

| `type` | `action` | When clicked |
| --- | --- | --- |
| `command` | A command, by its name in the command palette or its id | Runs the command |
| `link` | A web address, an `obsidian://` link, or a note such as `[[Projects]]` | Opens it |
| `note(Title)` | Optional: a template note | Creates a note named *Title* where Obsidian puts new notes, starting with the template's text, and opens it. Add `, split` to open it beside, or `, here` for the same tab. `{{title}}`, `{{date}}`, `{{time}}` and `{{date:FORMAT}}` are filled in. |

`color` is `accent` or one of the theme colors (`red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `pink`). The keys are the Buttons plugin's, so its `command` and `link` buttons move over by renaming the code block from `button` to `quire-button`. Quire uses its own name so the two plugins never fight over the same blocks.

## File icons

The **File icons** module shows icons where you find your notes, as Notion shows page icons everywhere:

- **File explorer:** next to the names of notes, folders and other files.
- **Tabs:** in front of the note's name.
- **Links:** in front of `[[links]]` to notes that have an icon, in Live Preview and Reading view, like Notion's page mentions. Embeds are left alone, and a link shows its Markdown without an icon while the cursor is in it.

Pick an icon from the file explorer's right-click menu (*Add icon* / *Change icon*), or with **Change icon of the current file**. It is the same picker as for page icons: every emoji, Obsidian's line icons in theme colors, or your own image.

Where icons are kept:

| For | Stored in |
| --- | --- |
| A note | Its frontmatter, `icon` and `icon_color`, the same as its page icon, so it travels with the note |
| A folder or another file | Quire's settings, by path. Renaming or moving keeps the icon. |
| Every note in a folder | A **folder rule** in *Settings → Quire → File icons*. A note with an icon of its own keeps it; in nested folders, the closest rule wins. |

### Coming from Iconize

*Settings → Quire → File icons → Import icons from Iconize* copies the icons you set with Iconize. Lucide icons (`LiBox`…) and emoji carry over; icons from other icon packs have no match in Obsidian's icon set and are skipped, and the import says how many. Iconize's name rules are not copied: add folder rules instead. Your notes are not changed. Afterwards, turn Iconize off; the module's page offers a button for it.

## Pinned commands

The **Pinned commands** module puts any command, from Obsidian or another plugin, where you can reach it with one click:

- **Selection toolbar:** buttons at its end.
- **Slash menu:** items under *Your commands*.
- **Right-click menu:** items in the editor's menu.
- **Note header:** buttons in the top right of every note, next to Obsidian's own.

In *Settings → Quire → Pinned commands*, add a command to a place with `+`, drag to reorder, and change its icon.

## Settings

*Settings → Quire* lists the modules by category. Each entry shows whether the module is on; open it to switch it, see whether another plugin overlaps, and change its options:

- **Slash menu:** the *Type / to insert a block* hint on empty lines, and the date format of the *Today* item ([Moment.js](https://momentjs.com/docs/#/displaying/format/) syntax, default `YYYY-MM-DD`).
- **Block actions** and **Formatting:** turn each group of keyboard shortcuts on or off. Every action is also a command, so you can give it another hotkey in *Settings → Hotkeys*.
- **Covers:** style (full width or inset), default height, and the fade's size, strength and curve.
- **Page icons:** icon size.
- **Outliner:** zoom (and whether clicking a bullet zooms in), smart select all, and keeping the cursor after bullets.
- **Columns** and **Buttons:** on or off; they have no other options.
- **Pinned commands:** which commands go where, in what order and with which icon.
- **File icons:** where icons show (file explorer, tabs, links), folder rules, and the import from Iconize.
- **Cover and icon display:** where covers and icons show (Reading view, Live Preview, Source mode), the *Add cover* / *Add icon* buttons on hover, and whether to hide their keys in the Properties view.
- **General:** the callout type of new callouts and toggles (default `note`), and a button that imports the settings of Blockwise and Canopy again.

All of these also show up in Obsidian's settings search.

## Installation

Quire needs Obsidian 1.13 or later.

### With BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat) from Obsidian's community plugins.
2. Run **BRAT: Add a beta plugin for testing** and enter `OkanDevX/obsidian-quire`.
3. Turn on **Quire** in *Settings → Community plugins*.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/OkanDevX/obsidian-quire/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/quire/`.
3. Reload Obsidian and turn on **Quire** in *Settings → Community plugins*.

## Contributing

Bug reports, ideas and pull requests are welcome. Report bugs and suggest features in [issues](https://github.com/OkanDevX/obsidian-quire/issues). See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build the plugin and run the tests.

## License

[MIT](LICENSE)
