# Meridian

An unofficial Chromium extension for [Star Wars Combine](https://www.swcombine.com/). Find your way between activities, compare owned items and keep a private Captain’s Log on this device. Choose **Sounding** for a dark watch or **Daywatch** for a light workspace.

![Two selected items and a separate survey scanner inspection in Sounding](docs/images/items-sounding.png)

[Same fictional scene before Meridian](docs/images/items-before.png) · [Daywatch](docs/images/items-daywatch.png) · [Navigate](docs/images/bridge-directory.png) · [Compact](docs/images/items-small.png) · [All checks and limitations](docs/verification.md)

## Try it locally

Use Node **24.22.3** from [`.nvmrc`](.nvmrc) and npm 11.7.0. Run commands in the repository root. Installation generates WXT’s TypeScript definitions.

```sh
npm ci
npm run preview
```

Open [My Owned Items](http://127.0.0.1:4173/) or [Daywatch](http://127.0.0.1:4173/items.html?theme=daywatch). The preview uses fictional data. Its [Log](http://127.0.0.1:4173/log.html) forgets entries on reload. Try the [Equipment example](http://127.0.0.1:4173/items.html?view=Equipment), [ship study](http://127.0.0.1:4173/ships.html) and [component gallery](http://127.0.0.1:4173/gallery.html).

## Install for play

```sh
npm run build
npm run zip
```

1. Open `chrome://extensions` in a dedicated Chromium profile. Enable **Developer mode**, choose **Load unpacked** and select `.output/chrome-mv3`. Keep a single copy enabled. The inspected package is `.output/swc-meridian-0.1.0-chrome.zip`. Extract it before loading it elsewhere.
2. Pin Meridian in the toolbar. Sign in personally or use the existing session. Open **My Owned Items**. If it was already open, finish any edits before refreshing the page.
3. **Navigate** searches available game links. Enter or ↓ focuses the first match. Press Enter on a link to follow it. Escape closes the directory and returns focus.
4. **Inspect** one item independently of the checked rows. Search highlights matches in place. Check two or more items here to compare them. Read the game's selection notices before using native actions.
5. **Captain’s Log** opens an extension page. Label a note manually, save it and close the Log to return to the same position. Export a JSON copy before removing Meridian or changing profiles. The export contains readable private text.

**Rollback.** Switch off **Meridian enabled** in the [toolbar](docs/images/settings.png) to restore the native page. **Visual redesign** and **Personal tools** are independent. If the toolbar fails, disable the extension in Chromium and reload the page once unsaved work is safe. Uninstalling can erase local notes.

## Scope

The shared navigation was inspected on **My Owned Items** and **Equipment**. The first detailed adapter is Items. Equipment retains its native work area. Ship inspection and comparison are available in the fictional study until a real ship list can be verified. [How the screens connect](docs/game-map.md)

The production extension matches only `https://www.swcombine.com/*` and asks for `storage`. No analytics, extra game requests, gameplay automation or traffic changes. The game owns actions and results. Read [SWC’s agreement, section 7](https://www.swcombine.com/technical/disclaimer.php). Seek a staff ruling before implementing anything that could alter play. No [API](https://www.swcombine.com/ws/) access is used.

## Develop and verify

```sh
npx playwright install chromium
npm run dev
```

`dev` launches an isolated temporary Chromium profile with WXT development reloads. Close that browser when done. For a signed-in review, keep the dedicated profile and follow the [one-tab setup](docs/live-review.md). Only review needs Microsoft’s [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm). Approve one tab in its chooser. These commands use the dedicated Chromium profile.

```sh
npm run dev:live -- --once
npm run live:attach -- --extension=chromium
npm run live:refresh
npm run live:inspect
npm run live:detach
```

`npm run dev:live -- --refresh` watches source changes in a separate terminal and updates Meridian in place on an approved, idle review screen. `npm run live:map -- equipment` reports structural flags and widths only. [Install the local Codex skills and use Impeccable](docs/design-workflow.md).

```sh
npm run check
npm run test:tooling
npm run test:e2e
npm run zip
```

`check` runs `format:check`, `typecheck`, `lint`, `test` and `build`. `lint` runs `lint:ts`, `lint:vue` and `lint:css`. Run `npm run format` or `npm run lint:fix` explicitly to change files. Browser checks use a separate loopback-only extension for page interactions. They also load the production build to verify host isolation, settings and Log persistence. Review fresh fictional captures in `test-results/` alongside [the references](docs/images/).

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
