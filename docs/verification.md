# Meridian 0.1.0 verification

The first milestone pairs a shared game shell with an in-depth **My Owned Items** adapter. Items supplied the strongest live evidence, with matching ownership tabs, a seven-column list and a native action area. Ship rows still need verification. [Equipment](images/equipment-shell.png) shows how the same bridge fits a second activity whose work area still belongs to the game.

## Evidence by surface

| Surface           | Signed-in review                                                                                                                                                 | Fictional extension tests                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared navigation | One approved Chromium tab, Items and Equipment. Both had the same alert strip and frame. The bridge recognized 20 destinations and added 15 original rail marks. | Directory filtering, current destination, keyboard order, link withdrawal, dynamic announcements, theme changes, reduced motion and disabling.                                    |
| My Owned Items    | Verified the seven-column structure, alignment, original selection controls, one inspector control per visible row and clearance above the action area.          | Inspection, comparison, search, hidden selections, warnings, native rename and grouping, replacement rows, long names, empty forms and focus restoration.                         |
| Equipment         | Verified the active destination, shortcuts, usable width and absence of an Items inspector.                                                                      | Checked the native field across navigation disclosure, zoom and a review-build refresh. The fictional work area models a different activity.                                      |
| Ship inventory    | No verified owned ship rows. The detailed ship adapter stays out of play.                                                                                        | Register, filters, multi-select, hidden scope, comparison, damage, keyboard inspection, details and return.                                                                       |
| Log and toolbar   | No player notes, private fields or live game actions used.                                                                                                       | Real extension pages with temporary storage. Create, edit, reload, search, export, delete confirmation, draft recovery, concurrent edits, failed writes and independent switches. |

At a 1920 × 879 browser viewport, both live pages kept the 96px bridge just beneath the 66px native menu and alert area. The rail occupied 150px. The remaining activity widths were 1754px on Items and 1750px on Equipment. The verified build had no horizontal overflow or overlapping bridge labels at that size. The final rail colors and underline, stricter ownership and checkbox checks, CSS-hidden rows and smaller production bundle were verified locally after disconnecting. No authenticated images, HTML or account details are part of these references.

The cross-screen check used the ordinary Equipment destination in the same approved tab. Review used structure, roles, styles and bounds. All form interaction, error simulation and repeatable browser checks ran locally. See [how to reconnect](live-review.md) and [the map of related activities](game-map.md).

## Visual and interaction review

The player selected Sounding and Daywatch from six code studies. A pinned inspector kept more rows stable during comparison than an expanded table row. Compact views keep a direct return to the opener. The [Impeccable critiques](design-review.md) record the issues before polish. Later finish and motion reviews cleared the inspected journeys, including the final distinction between hover and current position.

| Fictional case                                    | Reference                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Same two checks and scroll position at 1366 × 768 | [Original fixture](images/items-before.png) · [Sounding](images/items-sounding.png) · [Daywatch](images/items-daywatch.png)                            |
| 1920 × 1080                                       | [Sounding](images/items-wide.png) · [Daywatch](images/daywatch-wide.png)                                                                               |
| 390 × 844                                         | [Sounding](images/items-small.png) · [Daywatch](images/daywatch-small.png) · [Inspect](images/items-compact.png) · [Compare](images/items-compare.png) |
| Navigation                                        | [Directory](images/bridge-directory.png) · [Compact directory](images/bridge-compact.png) · [Equipment](images/equipment-shell.png)                    |
| Scanning and acting                               | [Browser zoom at 200%](images/items-zoom.png) · [Hidden selection notice](images/actions.png) · [Damaged ships](images/ships.png)                      |
| Personal tools                                    | [Log](images/log.png) · [Settings](images/settings.png)                                                                                                |

Impeccable first-viewport checks covered Items and Equipment at the three reference sizes. Playwright checked the actual controls inside Shadow DOM. An additional artwork contrast check sampled the label regions in 280 combinations of two themes, five shortcut sets and 28 widths between 320px and 2560px. The lowest observed contrast was 5.85 to 1. This measurement is specific to the tested art and labels.

Opening Navigate turns the compass and sends a brief sweep of light over the horizon. Keyboard focus arrives immediately. Frame review confirmed the directory takes its space on opening and releases it on closing, with no later jump during the sweep. Inspecting a different object settles its bearing and scatters eleven specks once. Checking another row leaves the portrait still. Reduced motion keeps the final marks without the movement. See the [design rules](../DESIGN.md).

A separate stress check expanded the fictional Items table to 150 rows, then changed one row. Each visible row kept one Inspect control. The header, an unaffected row’s button, keyboard focus and the typed search all survived the update, without horizontal overflow at 1366px.

## Reproduce the checks

Use the Node and npm versions in the [README](../README.md). Work in a clean checkout.

```sh
npm ci
npx playwright install chromium
npm run check
npm run test:tooling
npm run test:e2e
npm run zip
```

- A clean install must create `.wxt/tsconfig.json` and `.wxt/wxt.d.ts`. Run `npm run design:check` after the [local skill setup](design-workflow.md).
- `check` runs formatting verification, Vue and TypeScript checking, three lint passes, the unit and component suites and a production build. `test:tooling` creates and removes two temporary files under `src`. It checks the exact diagnostics for a floating promise, an unknown Vue template property, a missing list key and an invalid CSS property.
- The Chromium suite uses temporary profiles. A release test loads the unmodified production build, checks it leaves the fixture page alone and verifies Daywatch and Log persistence. A separate loopback manifest enables the page interaction tests. The clock, locale, font and sample names stay fixed. A test opens the private Log from an inspection, saves and reloads a note, then returns to the same selection, scroll and keyboard position. Other tests restore native form values, withdraw ambiguous links and reject malformed stored data.
- Axe checks include minimum target size and assertions that the scanner reached each intended extension surface. Tests also use real browser zoom, confirm columns line up and check for clipped elements. Browser images land in `test-results/`. Review them deliberately before replacing any tracked reference. An automated scan cannot certify every screen reader, physical touch device or native SWC screen.
- `zip` verifies the archive against the unpacked file tree byte for byte. It checks the manifest, exact host match and permissions, rejects development files and scans for fixture strings. The release has a single content script matching `https://www.swcombine.com/*` and asks only for `storage`. The unverified fleet adapter, its table layout and keyboard handlers are excluded at build time. The release inspection checks for their absence and the embedded shipyard artwork.

## What still needs direct evidence

**Ships** is the next inventory to verify when there is a real row to inspect. Prefer an approved tab. For an offline example, the minimum useful substitute is a sanitized heading, active ownership tab, column headings, one ordinary row, one row with a warning and the start of the action area. Preserve the checkbox’s relationship to its original form and any disabled control. Use invented text, identifiers, destinations and values.

**Equipment** needs a separate review before changing the work area. A fictional example should show the slot label, one carried or nearby object, a container boundary and the surrounding action form. Include a disabled or unavailable state if present.

**Other ownership modes, partial updates and navigation** need an approved view or a minimal before-and-after fragment of the affected wrapper, active tab, link or row. Preserve nesting, classes and field types. Strip scripts, tokens, private URLs, account text, real IDs, actual field values and hidden inputs. Never provide a saved authenticated page, request trace or browser profile. Unknown structures should keep their original controls.
