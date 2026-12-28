# Working on Meridian

Read [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and the [game map](docs/game-map.md). The user’s private master brief may be present locally. Read it when available and keep it out of Git. Respect machine-local privacy rules and blocked integrations, including renamed copies. Never probe a blocked service.

## Game boundaries

- Preserve SWC’s actions, controls, listeners, permissions, warnings, costs and feedback. Keep the inspected object separate from the checked set. Review [section 7](https://www.swcombine.com/technical/disclaimer.php) before changes affecting play. No gameplay automation, extra requests, scraping, API access, telemetry or traffic modification.
- Use only the player-approved tab with the named Playwright CLI session, following [live review](docs/live-review.md). Leave game controls to the player. Keep screenshots, interactions and automated checks on synthetic fixtures. Stop on a login, wrong origin or unexpected screen. Disconnect at the end.
- Never request login material. Keep profiles, private data, captures, generated skills, logs, local notes and builds out of version control. All committed examples must be fictional.

## Structure

- Use pnpm and the locked Node version. WXT generates `.wxt/` on install. Keep entrypoints thin. Use Vue Composition API with `<script setup lang="ts">`, typed props and emits and stable keys. Prefer computed views and explicit cleanup for effects.
- Selectors and validation belong in `src/adapters/`. Keep native DOM objects out of deep reactivity. Treat external values as text. Validate existing links, never synthesize actions. Unknown structures stay usable. Ship fixtures must remain development-only pending live evidence.
- `src/integration/` owns reversible mutations, scoped observers and Shadow DOM mounts. Restore native state on invalidation. Test a cloned row, hidden selection and an unsubmitted form. Preserve the active editor.
- Keep the notebook in the extension page. Validate storage and messages, coordinate writes with Web Locks and fail closed on conflicts or malformed data. Never send note text to game pages.
- Use the installed Impeccable skill for visual work. Follow [the workflow](docs/design-workflow.md) and [player scenario](docs/game-ui-brief.md). Preserve Nightwatch as the default, Daywatch and Eclipse, the bearing mark and original colored station glyphs. Favor tactile feedback tied to player intent, stillness at rest and reduced motion. Keep fictional item and ship art as neutral placeholders.

## Before handoff

Run `pnpm run check`, `pnpm run test:tooling`, `pnpm run test:e2e` and `pnpm run zip`. Confirm a fresh `pnpm install --frozen-lockfile` regenerates WXT types when setup changes. Do not weaken rules, bypass checks or update references automatically. Inspect all three themes at 1366×768, 1920×1080, 390×844 and 200% zoom. Report live evidence separately from fixture results and name remaining assumptions.
