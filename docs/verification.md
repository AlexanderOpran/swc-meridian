# Meridian 0.1.0 verification

The current local build pairs a shared game shell with an in-depth **My Owned Items** adapter. Items supplied the strongest live evidence, with matching ownership tabs, a seven-column list and a native action area. Ship rows still need verification. [Equipment](images/equipment-shell.png) shows how the same bridge fits a second activity whose work area still belongs to the game.

## Evidence by surface

| Surface           | Signed-in review                                                                                                                                                 | Fictional extension tests                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared navigation | One approved Chromium tab, Items and Equipment. Both had the same alert strip and frame. The bridge recognized 20 destinations and added 15 original rail marks. | Original game menu, scoped activity menus, Eclipse rail, alert badges, directory, keyboard order, withdrawn links, live announcements, three themes and disabling.                |
| My Owned Items    | Verified the seven-column structure, alignment, original selection controls, one inspector control per visible row and clearance above the action area.          | Location groups, native List, spatial movement, hover, pinning, comparison, search, hidden scope, warnings, original editors, partial updates, long names and empty forms.        |
| Equipment         | Verified the active destination, shortcuts, usable width and absence of an Items inspector.                                                                      | Checked the native field across navigation disclosure, zoom and a review-build refresh. The fictional work area models a different activity.                                      |
| Ship inventory    | No verified owned ship rows. The detailed ship adapter stays out of play.                                                                                        | Register, filters, multi-select, hidden scope, comparison, damage, keyboard inspection, details and return.                                                                       |
| Log and toolbar   | No player notes, private fields or live game actions used.                                                                                                       | Real extension pages with temporary storage. Create, edit, reload, search, export, delete confirmation, draft recovery, concurrent edits, failed writes and independent switches. |

**What was live.** At 1920 × 879 an earlier build kept the 96px bridge below the 66px native menu and alert area on both screens. Its rail occupied 150px. The remaining activity widths were 1754px on Items and 1750px on Equipment. No overflow or overlapping labels were observed at that size. The current horizontal navigation, 80px Eclipse rail, location views, search and floating readings were developed after disconnecting. They still need a signed-in visual check. No authenticated images, HTML or account details are part of these references.

The cross-screen check used the ordinary Equipment destination in the same approved tab. Review used structure, roles, styles and bounds. All form interaction, error simulation and repeatable browser checks ran locally. See [how to reconnect](live-review.md) and [the map of related activities](game-map.md).

## Visual and interaction review

The player selected Sounding and Daywatch from six code studies and requested a second dark theme. The [game UI brief](game-ui-brief.md) records the research and choices behind Eclipse. The [Impeccable review](design-review.md) explains the changes made after trying the game with a keyboard, mouse and emulated touch. All links below use synthetic data, neutral item placeholders and a fixed clock.

| Fictional case                                    | Reference                                                                                                                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same two checks and scroll position at 1366 × 768 | [Original fixture](images/items-before.png) · [Eclipse](images/items-eclipse.png) · [Sounding](images/items-sounding.png) · [Daywatch](images/items-daywatch.png)                            |
| 1920 × 1080                                       | [Eclipse](images/eclipse-wide.png) · [Sounding](images/items-wide.png) · [Daywatch](images/daywatch-wide.png)                                                                                |
| 390 × 844                                         | [Eclipse](images/eclipse-small.png) · [Sounding](images/items-small.png) · [Daywatch](images/daywatch-small.png) · [Inspect](images/items-compact.png) · [Compare](images/items-compare.png) |
| Navigation                                        | [Directory](images/bridge-directory.png) · [Compact directory](images/bridge-compact.png) · [Equipment](images/equipment-shell.png)                                                          |
| Scanning and acting                               | [Pinned warning](images/eclipse-warning.png) · [Compact warning](images/warnings-compact.png) · [Hidden selection notice](images/actions.png) · [Damaged ships](images/ships.png)            |
| True 200% browser zoom                            | [Eclipse](images/eclipse-zoom.png) · [Sounding](images/items-zoom.png) · [Daywatch](images/daywatch-zoom.png)                                                                                |
| Inspection and comparison                         | [Visible checks](images/eclipse-compare.png) · [List](images/items-list.png) · [Empty](images/items-empty.png) · [Partial update](images/items-updated.png)                                  |
| Personal tools                                    | [Log](images/log.png) · [Settings](images/settings.png)                                                                                                                                      |

Impeccable measured the first location heading and first Inspect button across all three themes at the three reference sizes. Both were fully in view, and the button responded to a click. A separate Chromium sweep of the local preview tested 46 widths between 320px and 1920px with zero, one and two items checked in each theme. The 414 combinations kept a stable header height during selection without clipping the tools. The real extension tests also check the first target at five intermediate widths.

Hovering or focusing opens a reading near the item. On shelves without lateral space the panel uses the larger vertical gap. At 600px and below a tap opens a bottom sheet. The tests cross slowly into a preview from all four sides, pin near a screen edge, page through warnings at a fixed point and return to the opener. Selecting an item sends a single glint across the horizon when space permits. A pinned portrait receives one brief bearing animation. Reduced motion keeps the final state. See the [design rules](../DESIGN.md).

A separate stress check expanded the fictional Items table to 150 rows, then changed one row. Each visible row kept one Inspect control. The header, an unaffected row’s button, keyboard focus and the typed search all survived the update, without horizontal overflow at 1366px.

## Reproduce the checks

The local Windows review on 27 December 2026 used Node 24.22.3 and pnpm 12.21.0. All 203 unit and component tests and 121 Chromium tests passed. Each of the four negative tooling probes produced its expected diagnostic. A separate clean install regenerated WXT’s declarations and passed the full static checks, unit tests and release build. All 16 production files matched the working build byte for byte. The ZIP check verified the same file set.

[Meridian CI](https://github.com/AlexanderOpran/swc-meridian/actions/workflows/ci.yml) runs the same checks on Ubuntu for pushes and pull requests to `main`. The Log tests require the tab to close on Space and its browser context to stay open. Chromium can acknowledge the key release after the tab has already closed. Both closing a saved note and confirming a discarded draft handle that ordering without retrying the test.

Use the Node and pnpm versions in the [README](../README.md). Work in a clean checkout.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm run check
pnpm run test:tooling
pnpm run test:e2e
pnpm run zip
```

- A clean install must create `.wxt/tsconfig.json` and `.wxt/wxt.d.ts`. Run `pnpm run design:check` after the [local skill setup](design-workflow.md).
- `check` runs formatting verification, Vue and TypeScript checking, three lint passes, the unit and component suites and a production build. `test:tooling` creates and removes two temporary files under `src`. It checks the exact diagnostics for a floating promise, an unknown Vue template property, a missing list key and an invalid CSS property.
- The Chromium suite uses temporary profiles. A release test loads the unmodified production build, checks it leaves the fixture page alone and verifies Daywatch and Log persistence. A separate loopback manifest enables the page interaction tests. The clock, locale, font and sample names stay fixed. A test opens the private Log from an inspection, saves and reloads a note, then returns to the same selection, scroll and keyboard position. Other tests restore native form values, withdraw ambiguous links and reject malformed stored data.
- Axe checks include minimum target size and assertions that the scanner reached each intended extension surface. Tests also use real browser zoom, confirm columns line up and check for clipped elements. Browser images land in `test-results/`. Review them deliberately before replacing any tracked reference. An automated scan cannot certify every screen reader, physical touch device or native SWC screen.
- `zip` verifies the archive against the unpacked file tree byte for byte. It checks the manifest, exact host match and permissions, rejects development files and scans for fixture strings. The release has a single content script matching `https://www.swcombine.com/*` and asks only for `storage`. The unverified fleet adapter, its table layout and keyboard handlers are excluded at build time. The release inspection checks for their absence, the bundled typeface and all three local SVG horizons. It rejects embedded raster art in the content script.

## What still needs direct evidence

**The current shell and Items** are the next live check. Verify the idle game frame, placement of the original controls, meaningful location labels, badges, long strings and bounds at the player’s viewport. If grouping cannot be supported, retain List or the native page. Leave all interactions to the player.

**Ships** is the next inventory to verify when there is a real row to inspect. Prefer an approved tab. For an offline example, the minimum useful substitute is a sanitized heading, active ownership tab, column headings, one ordinary row, one row with a warning and the start of the action area. Preserve the checkbox’s relationship to its original form and any disabled control. Use invented text, identifiers, destinations and values.

**Equipment** needs a separate review before changing the work area. A fictional example should show the slot label, one carried or nearby object, a container boundary and the surrounding action form. Include a disabled or unavailable state if present.

**Other ownership modes, partial updates and navigation** need an approved view or a minimal before-and-after fragment of the affected wrapper, active tab, link or row. Preserve nesting, classes and field types. Strip scripts, tokens, private URLs, account text, real IDs, actual field values and hidden inputs. Never provide a saved authenticated page, request trace or browser profile. Unknown structures should keep their original controls.
