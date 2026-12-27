# Meridian

An unofficial Chromium extension for [Star Wars Combine](https://www.swcombine.com/). Find gear by location, follow warnings through the hold and compare items without disturbing a selection. The private Captain’s Log stays on this device.

![Eclipse with two checked items in different locations and four gear warnings](docs/images/items-eclipse.png)

[Same fictional scene before Meridian](docs/images/items-before.png) · [Sounding](docs/images/items-sounding.png) · [Daywatch](docs/images/items-daywatch.png) · [Navigate](docs/images/bridge-directory.png) · [Compact](docs/images/eclipse-small.png) · [Checks and limitations](docs/verification.md)

## Try it locally

Use Node **24.22.3** from [`.nvmrc`](.nvmrc) and pnpm 12.21.0. Run commands in the repository root. Installation generates WXT’s TypeScript definitions.

```sh
pnpm install --frozen-lockfile
pnpm run preview
```

[Sounding](http://127.0.0.1:4173/items.html?theme=sounding) is the default dark theme. It shares horizontal menus and location shelves with [Daywatch](http://127.0.0.1:4173/items.html?theme=daywatch), the light theme. [Eclipse](http://127.0.0.1:4173/items.html?theme=eclipse) puts colored stations along the edge of a graphite workspace and places equipment from different locations side by side.

Try checking **Northline 4** and **Deepwell**, then hovering over **Beacon reserve**. Pin it with **Inspect**. Press Escape, jump to a location, then compare your two checks. **List** restores the original inventory order.

The preview uses invented items and plain art placeholders. Its [Log](http://127.0.0.1:4173/log.html) forgets entries on reload. Also available are the [Equipment example](http://127.0.0.1:4173/items.html?view=Equipment), [ship study](http://127.0.0.1:4173/ships.html) and [component gallery](http://127.0.0.1:4173/gallery.html).

## Install for play

```sh
pnpm run build
pnpm run zip
```

1. Open `chrome://extensions` in a dedicated Chromium profile. Enable **Developer mode**, choose **Load unpacked** and select `.output/chrome-mv3`. Keep a single copy enabled. The inspected package is `.output/swc-meridian-0.1.0-chrome.zip`. Extract it before loading it elsewhere.
2. Pin Meridian in the toolbar. Sign in personally or use the existing session. Open **My Owned Items**. If it was already open, finish any edits before refreshing the page.
3. Use **Navigate** or **Alt+K** to find a destination or visible item. Enter or ↓ focuses the first match. Follow a link or focus a piece of gear with Enter. Escape returns to the opener. **Menu** exposes the original navigation.
4. **Find an item** highlights matches in place. Arrow keys move between Inspect controls. Click or tap Inspect to open details and use ← or → to step through matches. The warning count opens a separate route through affected gear. Compare works on visible checks. The native form can include hidden checks, so read its selection notices before acting.
5. **Captain’s Log** opens an extension page. Label a note manually, save it and close the Log to return to the same position. Export a JSON copy before removing Meridian or changing profiles. The export contains readable private text.

**Rollback.** Switch off **Meridian enabled** in the [toolbar](docs/images/settings.png) to restore the native page. **Visual redesign** and **Personal tools** are independent. If the toolbar fails, disable the extension in Chromium and reload the page once unsaved work is safe. Uninstalling can erase local notes.

## Scope

An earlier build established the signed-in page structure on **My Owned Items** and **Equipment**. The redesigned shell, location views and floating readings have been exercised on fictional fixtures. Confirm those changes in a player-approved tab before relying on them in play. Equipment retains its native work area. Ship inspection and comparison stay in the fictional study pending a real ship list. [How the screens connect](docs/game-map.md)

The production extension matches only `https://www.swcombine.com/*` and asks for `storage`. No analytics, extra game requests, gameplay automation or traffic changes. The game owns actions and results. Read [SWC’s agreement, section 7](https://www.swcombine.com/technical/disclaimer.php). Seek a staff ruling before implementing anything that could alter play. No [API](https://www.swcombine.com/ws/) access is used.

## Develop and verify

```sh
pnpm exec playwright install chromium
pnpm run dev
```

`dev` launches an isolated temporary Chromium profile with WXT development reloads. Close that browser when done. For a signed-in review, keep the dedicated profile and follow the [one-tab setup](docs/live-review.md). Only review needs Microsoft’s [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm). Approve one tab in its chooser. These commands use the dedicated Chromium profile.

```sh
pnpm run dev:live --once
pnpm run live:attach --extension=chromium
pnpm run live:refresh
pnpm run live:inspect
pnpm run live:detach
```

`pnpm run dev:live --refresh` watches source changes in a separate terminal and updates Meridian in place on an approved, idle review screen. `pnpm run live:map equipment` reports structural flags and widths only. [Install the local Codex skills and use Impeccable](docs/design-workflow.md).

```sh
pnpm run check
pnpm run test:tooling
pnpm run test:e2e
pnpm run zip
```

`check` runs `format:check`, `typecheck`, `lint`, `test` and `build`. `lint` runs `lint:ts`, `lint:vue` and `lint:css`. Run `pnpm run format` or `pnpm run lint:fix` explicitly to change files. Browser checks use a separate loopback-only extension for page interactions. They also load the production build to verify host isolation, settings and Log persistence. Review fresh fictional captures in `test-results/` alongside [the references](docs/images/).

| Authored files                                         | Formatter | Checker                       | Linter                                         |
| ------------------------------------------------------ | --------- | ----------------------------- | ---------------------------------------------- |
| TypeScript and JavaScript, including tests and scripts | Oxfmt     | vue-tsc                       | Type-aware Oxlint                              |
| Vue templates and scripts                              | Oxfmt     | vue-tsc with strict templates | ESLint with Vue, typed rules and accessibility |
| CSS and Vue style blocks                               | Oxfmt     | Stylelint with PostCSS        | Stylelint standard Vue                         |
| HTML, Markdown, YAML and JSON                          | Oxfmt     | Build or consuming tool       | No separate linter                             |

VS Code recommends **Vue - Official**, **Oxc**, **ESLint** and **Stylelint** in [workspace settings](.vscode/extensions.json). CI uses the locked tools without any signed-in session or global skills.

## Add a screen

1. Review [the game map](docs/game-map.md), [product](PRODUCT.md) and [design system](DESIGN.md). Check a player-approved screen and model the minimal structure with invented content in `preview/`.
2. Add a narrow detector in `src/adapters/`. Test wrong ownership, duplicates, partial updates and missing evidence. Return no binding on ambiguity. Verify the surrounding shell separately.
3. In `src/integration/` bind the original controls, register cleanup and pass typed models into `src/features/`. Keep page styles scoped in `src/styles/`. Exercise disable, re-enable, native forms, focus, keyboard and zoom on the fixture before enabling a verified route. See [AGENTS.md](AGENTS.md).
