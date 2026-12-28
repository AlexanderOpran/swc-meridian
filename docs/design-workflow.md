# Designing Meridian with Impeccable

Meridian is a game interface. Start with the player's decisions, the native artwork, and what it feels like to handle the gear. Keep the game's warnings, costs and original actions intact. Use the local Vite fixtures for design experiments.

## Project setup

The installer and engine are pinned in the pnpm lockfile. A fresh checkout needs one explicit skill install to register the project with Codex.

```sh
pnpm install --frozen-lockfile
pnpm exec impeccable install --providers=codex --scope=project
pnpm exec playwright-cli install --skills
pnpm run design:check
pnpm run preview
```

The Codex skill is at `.agents/skills/impeccable/SKILL.md`. Its command launcher ends in `.cmd` on Windows. The installer may offer local design hooks. Only the user can trust the hooks in Codex. The project keeps working without them. Restart the Codex session after installation if the skill list still shows an older set.

The result of `$impeccable init` is [PRODUCT.md](../PRODUCT.md). It records the player, purpose, commitments, evidence and constraints. The [project configuration](../.impeccable/config.json) selects code-led exploration. The [live picker configuration](../.impeccable/live/config.json) targets local preview pages only. Keep the picker out of WXT entrypoints, production builds and authenticated game pages.

## Review a change

1. Read the relevant [surface brief](../.impeccable/surfaces/) and [design system](../DESIGN.md). Check which selectors have live evidence.
2. Walk through the [player scenario](game-ui-brief.md) using the same items in [Nightwatch](http://127.0.0.1:4173/items.html?theme=nightwatch), [Eclipse](http://127.0.0.1:4173/items.html?theme=eclipse) and [Daywatch](http://127.0.0.1:4173/items.html?theme=daywatch). Use the [Equipment study](http://127.0.0.1:4173/items.html?view=Equipment) and an [unchanged native page](http://127.0.0.1:4173/native-items.html?view=Equipment) to catch accidental global resets. Both studies and the older [ship list](http://127.0.0.1:4173/ships.html) stay outside the release.
3. Apply `$impeccable critique`, `$impeccable audit` and `$impeccable polish` to the rendered changes. Use `$impeccable animate` and `$impeccable delight` for feedback. Verify full and reduced motion. Check theme persistence, long labels, selection scope, returned focus, small windows and 200% zoom.
4. Record durable decisions in the design system and rerun the documented checks. Preserve the existing visual references until a deliberate review approves their replacement.

The six original code studies examined a pinned inspector, a navigation rail, a left dossier, a daylight register, an artwork-led portrait and a dense comparison strip. The player chose Nightwatch and Daywatch, and later asked for Eclipse. A second round compared three arrangements for the inventory: the existing shelves, a dense ledger and a stowage plan. The plan became the default because places stay side by side and every item keeps one spot. The ledger became List. Verify that the location symbols match between inventory and picker, the preview stays put when pinned, repeated taps can follow warnings, a jump returns to the exact row and native selection survives all layout changes.
