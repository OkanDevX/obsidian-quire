# Contributing to Quire

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/OkanDevX/obsidian-quire/issues/new/choose) and include:

- your Obsidian version, operating system, theme and Quire version,
- which module is involved, and which other plugins are on,
- the Markdown you started with, where the cursor or selection was, and what you pressed,
- what you expected and what happened instead.

Editing bugs are much easier to fix with the exact Markdown text, so paste it in a code block.

## Development setup

You need [Node.js](https://nodejs.org) 18 or later.

```sh
git clone https://github.com/OkanDevX/obsidian-quire.git
cd obsidian-quire
npm install
```

### Build into a test vault

Use a separate vault for development, not your main one. Point `OBSIDIAN_PLUGIN_DIR` at the plugin folder inside it and the build copies `main.js`, `manifest.json` and `styles.css` there:

```sh
# macOS / Linux
OBSIDIAN_PLUGIN_DIR="/path/to/test-vault/.obsidian/plugins/quire" npm run dev
```

```powershell
# Windows PowerShell
$env:OBSIDIAN_PLUGIN_DIR = "C:\path\to\test-vault\.obsidian\plugins\quire"; npm run dev
```

`npm run dev` rebuilds on every change. Reload the plugin in Obsidian to see it (turn it off and on, or install the [Hot Reload](https://github.com/pjeby/hot-reload) plugin).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Build in watch mode with source maps |
| `npm run build` | Type-check and build a minified `main.js` |
| `npm test` | Run the editor operation tests |
| `npm run typecheck` | Type-check only |
| `npm run emoji` | Generate `src/page/emoji-data.ts` from emojibase-data |

## Project layout

| Path | Contents |
| --- | --- |
| `src/main.ts` | Plugin entry point: loads and unloads modules, saves settings |
| `src/core/` | What every module shares: the module base class (`module.ts`), stored data and defaults (`data.ts`), the settings tab (`settings-tab.ts`), overlap detection (`conflicts.ts`) and the import from Blockwise and Canopy (`import.ts`) |
| `src/editor/` | Editor code several modules use: block parsing (`blocks.ts`), editor operations (`ops.ts`), shortcuts (`keymap.ts`), menu helpers |
| `src/modules/<id>/` | One folder per module. `index.ts` holds the module class; the rest is its own code |
| `src/page/` | The page header that Covers and Page icons share: the cover view, the cover and icon pickers, uploads and emoji data |
| `test/ops.test.ts` | Tests for the editor operations |

The operations in `src/editor/ops.ts` are plain [CodeMirror 6](https://codemirror.net) commands: they take an `EditorView`, make one transaction (one undo step) and return `true`. They do not import Obsidian, so the tests run in Node without it.

## Adding a module

1. Add its id to `MODULE_IDS` in `src/core/data.ts`, and a section with defaults to `QuireData` if it has settings.
2. Create `src/modules/<id>/index.ts` with a class that extends `QuireModule`: give it a `name`, a `description`, a `category` and the `conflicts` it has with other plugins.
3. Register what it does while it is on: commands with `this.addCommand`, events with `this.registerEvent` in `onload`, editor extensions in `editorExtensions()`. Quire removes all of them when the module is turned off.
4. Return its options from `settingItems()` as Obsidian setting definitions. Control keys are `<section>.<key>`, for example `slashMenu.dateFormat`.
5. Add it to the list in `src/main.ts`, and describe it in the README's module table.

## Guidelines

- **Notes stay plain Markdown.** Never store anything a Markdown editor or another Obsidian plugin would not understand. Settings of a note go in its frontmatter.
- **Native first.** Use Obsidian's own components (`Menu`, `EditorSuggest`, `Modal`, `SuggestModal`, setting definitions) so themes style them. Where Obsidian has none, build from its CSS classes. Custom CSS may only use the theme's variables (`--background-primary`, `--interactive-accent`, `--radius-m`…), never fixed colors, fonts or radii.
- **Every module can be turned off**, and nothing it adds may stay behind when it is.
- **Do not take Obsidian's default hotkeys.** Obsidian's hotkeys run before editor shortcuts, so a clashing shortcut would silently not work. Every action must also be available as a command.
- **One undo step per action.** Each operation dispatches a single transaction.
- **Add a test** in `test/ops.test.ts` for every bug fix and every new operation.
- **English** for code, comments, commit messages and documentation.
- Run `npm run build` and `npm test` before opening a pull request.

## Releasing (maintainers)

1. Add the changes to `CHANGELOG.md` under a heading for the new version.
2. Run `npm version patch` (or `minor`). This updates `package.json`, `manifest.json` and `versions.json`, commits and tags.
3. Push with tags: `git push --follow-tags`. The release workflow builds the plugin and publishes a GitHub release with `main.js`, `manifest.json` and `styles.css`.
