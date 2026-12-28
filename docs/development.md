# Development

Use Node 24.22.3 (see [`.nvmrc`](../.nvmrc)) and pnpm 12.21.0, and run every command in the root of the repository. [AGENTS.md](../AGENTS.md) has the rules of the project. Read them before you change anything.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

## Look at your work

| Command            | What it does                                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run preview` | Serves the practice pages with live reload. Start at [screens.html](http://127.0.0.1:4173/screens.html). Personal Notes there forgets everything on every reload. |
| `pnpm run dev`     | Opens the extension in a temporary browser profile and reloads it on changes. Close that browser when you're done.                                                |
| `pnpm run build`   | Writes the extension to `.output/chrome-mv3`.                                                                                                                     |
| `pnpm run zip`     | Packs it and checks the contents of the archive. Extract the archive before you load it.                                                                          |

To review a screen in the real game, follow [live review](live-review.md). It works on one tab that the player has approved, and it never presses a control of the game.

## Check your work

```sh
pnpm run check
pnpm run test:tooling
pnpm run test:e2e
pnpm run zip
```

`check` runs formatting, types, linting, unit tests and a build. `test:tooling` proves that the linters still catch what they should. `test:e2e` builds the extension and tries it in a real browser on fictional pages. It takes a few minutes. The pictures it takes are in `test-results/`. Compare them with [the references](images/) by eye.

`pnpm run format` and `pnpm run lint:fix` change files. The checks never do.

| Files                         | Formatter | Checked by                              |
| ----------------------------- | --------- | --------------------------------------- |
| TypeScript                    | Oxfmt     | vue-tsc, type-aware Oxlint              |
| Vue templates and scripts     | Oxfmt     | vue-tsc, ESLint with Vue and a11y rules |
| CSS and Vue style blocks      | Oxfmt     | Stylelint                               |
| HTML, Markdown, YAML and JSON | Oxfmt     |                                         |

`zip` packs the extension and looks inside. It refuses photos and other pixel pictures, so that no art of the game gets in. Meridian's own drawings are SVG.

VS Code suggests the matching extensions when you open the folder. CI runs the same checks on every push to `main`.

## Publish a version

1. Set the new version in `package.json` and describe it for players in [CHANGELOG.md](../CHANGELOG.md), under a heading with the same number.
2. Commit, push to `main` and wait for CI.
3. Push a tag with that number:

```sh
git tag v0.2.0
git push origin v0.2.0
```

The [release workflow](../.github/workflows/release.yml) runs all checks again, packs the extension and publishes it on GitHub with `meridian.zip` and the text from the changelog. It takes about 15 minutes. It stops if the tag and the version differ or the changelog has nothing about it.

**Browser stores.** Nothing is sent to a store yet. The first version has to be entered there by hand, with a developer account, a description, pictures and a statement about private data. After that, `wxt submit` can send each new ZIP to the Chrome Web Store and to Edge Add-ons. It is already installed and would become one more job in the release workflow, with the keys of the store as secrets of the repository.

## Where things are

| Folder            | Contents                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `src/entrypoints` | The parts the browser starts: content script, background worker, toolbar popup and notes                       |
| `src/adapters`    | Read the game's pages and find its controls. An unknown structure gives no result, and the page stays as it is |
| `src/integration` | Changes the page and can undo every change                                                                     |
| `src/features`    | The screens, as Vue components that get plain data                                                             |
| `src/styles`      | Tokens for the three themes and the styles of the screens                                                      |
| `preview`         | Practice pages with invented data                                                                              |

## How a page appears

The content script starts before the browser has painted anything. It covers the game's page, reads the settings, waits until the page is complete and then draws the screen. Meanwhile the browser keeps showing the previous page, so the player sees one change instead of three. If anything goes wrong, the cover removes itself after three seconds. The code is in [`page-change.ts`](../src/integration/page-change.ts).

The wait plays on the page that the player leaves. It is never replaced by a script: the browser loads the next page as always, and Meridian only watches it do so. Three files share the work:

- [`shape.ts`](../src/integration/shape.ts) notes the outline of a finished screen: place, size, corner and tone of every box and line of text. It keeps no words. The note lives in the session storage of the extension until the browser closes.
- [`stage.ts`](../src/integration/stage.ts) draws such a note as a skeleton, on the page being left and, if the next page needs longer, on that one too. It also moves the pictures that both screens share.
- `page-change.ts` decides when. Only an ordinary link to a page of the game's menus gets a skeleton. A form, a reload or any other link may be an action, so the page stays as it is.

A new screen needs nothing for this. Its skeleton comes from its own first visit.

## Add a screen

1. Read [the screen map](screen-map.md), [the product notes](../PRODUCT.md) and [the design system](../DESIGN.md). Look at the real page with the player's approval, and rebuild its structure with invented content in `preview/screens`.
2. Write an adapter in `src/adapters`. Test it with missing parts, duplicates and pages of somebody else. When in doubt it returns nothing.
3. Add the screen to `src/features` and register it in `src/features/screens/registry.ts`. Every control of the original page has to stay reachable.
4. Test it in all themes with keyboard, touch and 200% zoom, and switch Meridian off and on again while a form is filled in.

[The design workflow](design-workflow.md) explains the design tools.
