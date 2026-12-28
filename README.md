# Meridian

An unofficial Chromium extension for [Star Wars Combine](https://www.swcombine.com/). See your gear in the place where it lies, follow warnings through the hold and compare items without disturbing a selection. The private Captain’s Log stays on this device.

![Eclipse with two checked items in different locations and four gear warnings](docs/images/items-eclipse.png)

[Same fictional scene before Meridian](docs/images/items-before.png) · [Nightwatch](docs/images/items-nightwatch.png) · [Daywatch](docs/images/items-daywatch.png) · [Navigate](docs/images/bridge-directory.png) · [Compact](docs/images/eclipse-small.png) · [Checks and limitations](docs/verification.md)

## Try it locally

Use Node **24.22.3** from [`.nvmrc`](.nvmrc) and pnpm 12.21.0. Run commands in the repository root. Installation generates WXT’s TypeScript definitions.

```sh
pnpm install --frozen-lockfile
pnpm run preview
```

The three themes share one layout and differ in material. [Nightwatch](http://127.0.0.1:4173/items.html?theme=nightwatch), the default, is ink blue with ivory type and moulded lockers under a warm lamp. [Daywatch](http://127.0.0.1:4173/items.html?theme=daywatch) is a printed manifest in white and deep teal. [Eclipse](http://127.0.0.1:4173/items.html?theme=eclipse) is cut graphite with violet light. Every item stays in the same spot when you switch.

Try checking **Northline 4** and **Deepwell**. A dock rises with both. Hover over **Beacon reserve** and pin it with **Inspect**. Under its warning are power cells that are still fine. Jump to another location, then press Escape to return to the row you left. Compare your two checks. **List** keeps the game's own order of rows.

The preview uses invented items and plain art placeholders. Its [Log](http://127.0.0.1:4173/log.html) forgets entries on reload. Also available are the [older ship study](http://127.0.0.1:4173/ships.html) and the [component gallery](http://127.0.0.1:4173/gallery.html).

Character, Equipment, Party, Ships, Room Travel, Ground Travel, Scanner, Weapons Targeting, Weapons Overview, Cockpit, Travel Planner, Market, Messages and Events have screens of their own as well. [All screens](http://127.0.0.1:4173/screens.html) opens each one in every theme on a fictional page. Production is a study. It stays out of the release until its real page has been seen.

## Install for play

```sh
pnpm run build
pnpm run zip
```

1. Open `chrome://extensions` in a dedicated Chromium profile. Enable **Developer mode**, choose **Load unpacked** and select `.output/chrome-mv3`. Keep a single copy enabled. The inspected package is `.output/swc-meridian-0.1.0-chrome.zip`. Extract it before loading it elsewhere.
2. Pin Meridian in the toolbar. Sign in personally or use the existing session. Open any page of the game. If one was already open, finish your edits before refreshing it. **Original page** at the top right of a screen shows the game's own page, and another press brings Meridian back.
3. Use **Navigate** or **Alt+K** to find a destination or visible item. The first result is lit and Enter opens it. The arrow keys reach the others. Escape returns to the opener. **Menu** exposes the original navigation.
4. **Find an item** marks matches where they lie, and Enter steps through them. Arrow keys move between items. Click or tap Inspect to pin the details and use ← or → for the next match. The warning count opens a separate route through affected gear. The dock counts every check, also the ones that a filter hides, and the small cross on a token unchecks that item. Compare works on the visible ones. On a phone the game's filter, sort and selection tools unfold from one key beside the places. Meridian remembers whether you use **By location** or **List**.
5. **Captain’s Log** opens an extension page. Label a note manually, save it and close the Log to return to the same position. Export a JSON copy before removing Meridian or changing profiles. The export contains readable private text.

**Rollback.** Switch off **Meridian enabled** in the [toolbar](docs/images/settings.png) to restore the native page. **Visual redesign** and **Personal tools** are independent. If the toolbar fails, disable the extension in Chromium and reload the page once unsaved work is safe. Uninstalling can erase local notes.

## Scope

The screens follow the structure of a player's own pages, read on 28 December 2026 from one new account. That account owns one ship and little gear, so states it couldn't show are tested on fictional pages only. [The list of them](docs/verification.md#what-still-needs-direct-evidence) is part of the verification notes. A page that differs from what an adapter expects keeps the game's own layout. So does every page without a screen, and both wear the theme's colors. [How the screens connect](docs/game-map.md) · [What was built and why](docs/screen-map.md)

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

1. Review [the screen map](docs/screen-map.md), [product](PRODUCT.md) and [design system](DESIGN.md). Check a player-approved screen and model the minimal structure with invented content in `preview/`.
2. Add a narrow detector in `src/adapters/`. Test wrong ownership, duplicates, partial updates and missing evidence. Return no binding on ambiguity. Verify the surrounding shell separately.
3. In `src/integration/` bind the original controls, register cleanup and pass typed models into `src/features/`. Keep page styles scoped in `src/styles/`. Exercise disable, re-enable, native forms, focus, keyboard and zoom on the fixture before enabling a verified route. See [AGENTS.md](AGENTS.md).
