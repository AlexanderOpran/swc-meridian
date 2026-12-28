# Meridian 0.2.0 verification

Meridian redraws the shared game frame and seventeen kinds of pages. Sixteen of them were fitted to real pages from a signed-in review. Production is a study on an invented page and stays out of the release.

## Evidence by surface

The signed-in review took place on 28 December 2026 in one approved Chromium tab in Nightwatch, at 1920 × 879 and later at 1170 × 605. The player asked for it and allowed the pages to be opened for them. Pages were opened one at a time through ordinary links. No form was sent, no game control was pressed and nothing on the account was changed. Opening the lists of events and of the inventory does clear the game's own lamps for new entries, as it does for any reader.

**Seen live** means the screen was looked at on the real page. A later round on the same day polished every screen, redesigned the checkboxes and changed how pages appear. NPC Control, Combat Events and the nine other lists of the inventory were built after it. Both rounds were checked on fictional pages and on private saved copies of the real ones, not in the signed-in tab.

| Surface                        | Signed-in review | Not seen yet                                                                                                               |
| ------------------------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Shared navigation              | Seen live        | A faction member's menus, the look of a page inside the market                                                             |
| My Owned Items                 | Seen live        | Several pages, tags, damaged gear, the game's answers to its actions                                                       |
| Character                      | Seen live        | Wounds, a faction, written texts, no free points, the highest level                                                        |
| Equipment                      | Seen live        | More than one piece of loose gear, gear of companions, crates and their contents, dialogs, the marking of a chosen picture |
| Party                          | Seen live        | Cards of other members, Add to Party, other fitouts, an empty party                                                        |
| Ships                          | Seen live        | Several pages, tags, damage, passengers, protected ships, empty or filtered lists                                          |
| Messages and Events            | Seen live        | Whether Delete asks first, empty pages, marks for unread letters                                                           |
| Market, first page             | Seen live        | Single offers, bids and the wording of an empty market. Those pages keep the game's layout                                 |
| Ground Travel and Scanner      | Seen live        | The answer after Go or Abort, ground without sensors, hostile surroundings, vehicles, droids or stations on the map        |
| Weapons Targeting and Overview | Seen live        | More than one group of targets, friends among them, the page's words for an empty list, the answer after an attack         |
| NPC Control                    | Saved copy       | More than one NPC, a page without NPCs, the portraits of women beyond their file name                                      |
| Combat Events                  | Saved copy       | The list of reports, an empty list                                                                                         |
| Vehicles and eight other lists | One saved copy   | Every row. Only the empty list of facilities was saved, so people, bars and facts of all nine kinds are inferred           |
| Room Travel                    | Seen live        | Locked doors, passwords, several rooms in one direction, other floors                                                      |
| Cockpit and Travel Planner     | Seen live        | A docked ship, hyperspace, voyages other than to a planet and on its ground, maps of a system, sector or the galaxy        |
| Production                     | None             | Everything. Its markup is invented                                                                                         |
| Notes and toolbar              | Not needed       | Player notes and private fields were never opened. Real extension pages with temporary storage are tested instead          |

The account was new. Whatever needs months of play, like a long list, a faction or a damaged fleet, has only been tried on fictional pages. A structure that an adapter doesn't recognize leaves the original page in place.

**Fictional browser tests** cover every surface. For the frame: the original menu, the station rail, alert badges, the directory, keyboard order, withdrawn links and disabling. For Items: both layouts, spatial movement, preview, pinning, comparison, search, warnings, original editors, partial updates, long names and empty forms. For every other screen: three themes, keyboard, touch, narrow windows, one press for one press, and the way back to the original page. For Personal Notes: create, edit, reload, search, export, delete, draft recovery, concurrent edits and failed writes.

No authenticated images, HTML or account details are part of the references. See [how to reconnect](live-review.md), [the screens](screen-map.md) and [the map of related activities](game-map.md).

## Visual and interaction review

The [game UI brief](game-ui-brief.md) records the research and the choices. The [Impeccable review](design-review.md) explains what changed after trying the game with a keyboard, mouse and emulated touch. All pictures use synthetic data, neutral item placeholders and a fixed clock.

| Fictional case                                    | Reference                                                                                                                                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same two checks and scroll position at 1366 × 768 | [Original fixture](images/items-before.png) · [Nightwatch](images/items-nightwatch.png) · [Daywatch](images/items-daywatch.png) · [Eclipse](images/items-eclipse.png)                          |
| 1920 × 1080                                       | [Nightwatch](images/items-wide.png) · [Daywatch](images/daywatch-wide.png) · [Eclipse](images/eclipse-wide.png)                                                                                |
| 390 × 844                                         | [Nightwatch](images/items-small.png) · [Daywatch](images/daywatch-small.png) · [Eclipse](images/eclipse-small.png) · [Inspect](images/items-compact.png) · [Compare](images/items-compare.png) |
| Navigation                                        | [Directory](images/bridge-directory.png) · [Compact directory](images/bridge-compact.png) · [Equipment](images/equipment-shell.png)                                                            |
| Scanning and acting                               | [Pinned warning](images/eclipse-warning.png) · [Compact warning](images/warnings-compact.png) · [Checks out of view](images/actions.png) · [Damaged ships](images/ships.png)                   |
| True 200% browser zoom                            | [Nightwatch](images/items-zoom.png) · [Daywatch](images/daywatch-zoom.png) · [Eclipse](images/eclipse-zoom.png)                                                                                |
| Inspection and comparison                         | [Comparison](images/eclipse-compare.png) · [List](images/items-list.png) · [Empty](images/items-empty.png) · [Partial update](images/items-updated.png)                                        |
| Personal tools                                    | [Notes](images/notes.png) · [Settings](images/settings.png)                                                                                                                                    |

**Room for equipment.** At 1366 × 768 all four places and 14 of the 15 fictional items are fully in view, against 12 items in three places with the previous design. At 1920 × 1080 all 15 are. The first item starts at 210px, on a phone as well, where it used to start at 399px, because the game's own tools fold behind one key. Before the redesign the header alone moved its controls when something was checked. Now nothing in the deck moves for a check, a search or a warning. In a window of 683 × 384, a laptop at 200% zoom, the same key brings it from 271 to 158px.

**The old page is never seen.** The content script used to start after the game's page was painted. A film of the tab, on fictional pages from a local server with an answer after 250 ms, showed the game's own page for about 190 ms on every change and for 107 ms on the way back. It also lost the scroll position on the way back. Now no frame shows it: the pressed station lights up within one frame, and the finished screen fades in. Going back shows the complete page at the old position in its first frame. A test looks at every painted frame. Others cover a page without a screen, Meridian switched off, the first page after a start of the browser, a stopped page change and the way back. Slow pages were filmed but have no test.

**A page change reads as one move.** Page changes between Items, Party and Cockpit were filmed frame by frame, with answers after 20 to 450 ms. The old screen has all but gone before the new one appears. The skeleton was compared with its real screen on eight screens in several combinations of theme and size, at 200% zoom and on a page without a screen. Tests check that a skeleton has its lines where the words will be and holds no words, that it comes after a slow answer and goes when the player stops the wait, that an open panel gives way to it, that a form, an action and a reload leave the page alone, and that the glide and the moving picture arrive. How fast the real game answers a signed-in player has not been measured, and nobody has seen these changes on the live site yet.

**Drawing.** The time from the first byte of the answer to the finished picture was compared with the previous build. Both opened the same fictional pages in turns, fifteen times each, in a Chromium that draws without a graphics card. The middle values in ms: Items 276 → 204, Party 198 → 162, Market 181 → 160, Equipment 209 → 187, Ships 191 → 176, Character 130 → 118. Messages (135 → 131) and Cockpit (137 → 133) are the same within the noise. The gain comes from asking the browser for one layout where it used to need two or three.

**The first picture is the final one.** The typeface comes out of the bundle as bytes and is ready before the first card is measured. Before that, the cards took their places in three steps within 180 ms of every page load. A script that logs the position of every card on each frame now sees one step.

**Same spot in every theme.** A test compares the position and size of every item in Nightwatch, Daywatch and Eclipse, in both layouts and at three window sizes. The three lists are equal to the pixel.

**Stillness.** A test records the box of every control and its label through hover, focus, press, selection and release, in all three themes. None changes. Every study has the same test for its own controls. Two more hold the list still while an item is renamed, and the Actions key while the game's controls open above it. Another set presses through the small turns of a session: closing a panel from its corner, putting the filter form away, letting go of a check on a hidden row and searching on a phone.

**Response.** On the development preview with 15 items, a check reaches the screen within 88 ms the first time and 32–40 ms after that. A reading takes 56 ms, a comparison 96 ms, a letter in the search 48 ms and the other layout 64 ms. Each figure is the longest delay from the press to the next picture that the browser reported in one run.

**Motion.** A pinned item closes its brackets in 260ms. A check raises the dock in 220ms and sends one band of light through its card. Nothing moves at rest. Reduced motion shows the final state at once, and a test confirms that the light stays off in that mode. See the [design rules](../DESIGN.md).

**Quick keys.** Browser tests hold Alt and press a number in all three themes. Exactly one page opens, nothing on the rail moves, and nothing happens while a text field has the focus or the rail is hidden. Whether Windows still opens the browser's own menu after a long press of Alt has not been tried by hand.

**Pages without a screen.** The margins, tables and tabs were compared before and after on private saved copies of twelve real pages, and are tested on one invented page. The new layout has not been seen on the live site yet. The same is true for the edge keys of Ground Travel, the empty lists, the weapon columns of the Cockpit and the new figure on Equipment.

**The other lists.** Tests open all nine with rows and without, compare the number of rows with the page behind them, run the accessibility scan and check that a phone never scrolls sideways. One droid is read, selected and handed over.

**NPC Control.** Tests check it in three themes at two sizes, the count of worn pieces, the load, the link that the game provides, the light on the figure and a party without NPCs.

**The Equipment figure.** Tests check that each empty place has its picture, that worn gear is put on the figure and a free place shows its piece under the pointer and the keyboard, that a press on the body counts as one on the place, that only new gear is marked as new, that the figure becomes a woman after a visit to the page of a female character and stays one, that the arrow keys reach the places by their position, and that no name is cut at four widths. It was looked at in all three themes at 1366 × 768, 1920 × 1080 and 390 × 844, at 200% zoom, and on a saved copy of the real page. It is drawn with 83 kB of SVG paths. Moving the pointer across eight places kept 60 frames per second in one run.

**Order.** Tests compare the order of the rail, the activity menu, Navigate and the game's own menu, and the order of facts in a list row, a comparison and a reading. Others read the toolbars of Ships, Equipment and Market from left to right.

**Contrast.** Every pair of text and ground in the theme tokens measures at least 4.5:1, with the light of a pressed or hovered key included. The lowest are 4.51 in Nightwatch, 4.57 in Daywatch and 4.52 in Eclipse, each the accent on a lit key under the pointer. Ordinary facts and labels measure 4.8:1 or more.

**Large inventories.** An independent code review expanded the fictional table to 250 rows. Memory stayed flat over 24 reconnections and 450 changes to rows, and the submitted form data was identical with the dock and the comparison open.

**Stored locally.** The extension keeps its switches, the theme, the choice between By location and List, and whether the figure on Equipment is a man or a woman in its own storage, beside the notes themselves. A copy of these settings, without the notes, is in session storage, so that a page can read them before its first paint. Session storage also holds the outline of each screen for its skeleton: places and sizes of boxes, and for each picture a number that tells whether two pictures are the same. The browser deletes it when it closes. The game can read none of this. No word, value, place or search is stored.

## Reproduce the checks

The local Windows review on 28 December 2026 used Node 24.22.3 and pnpm 12.21.0. All 666 unit and component tests and 527 Chromium tests passed. Each of the four negative tooling probes produced its expected diagnostic. The ZIP check compared the archive with the working build byte for byte.

[Meridian CI](https://github.com/AlexanderOpran/swc-meridian/actions/workflows/ci.yml) runs the same checks on Ubuntu for pushes and pull requests to `main`. The tests of the notes require the tab to close on Space and its browser context to stay open. Chromium can acknowledge the key release after the tab has already closed. Both closing a saved note and confirming a discarded draft handle that ordering without retrying the test.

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
- The Chromium suite uses temporary profiles. A release test loads the unmodified production build, checks it leaves the fixture page alone and verifies that Daywatch and the notes persist. A separate loopback manifest enables the page interaction tests. The clock, locale, font and sample names stay fixed. A test opens the private notes from an inspection, saves and reloads a note, then returns to the same selection, scroll and keyboard position. Other tests restore native form values, withdraw ambiguous links and reject malformed stored data.
- Axe checks include minimum target size and assertions that the scanner reached each intended extension surface. Tests also use real browser zoom, confirm columns line up and check for clipped elements. Browser images land in `test-results/`. Review them deliberately before replacing any tracked reference. An automated scan cannot certify every screen reader, physical touch device or native SWC screen.
- `zip` verifies the archive against the unpacked file tree byte for byte. It checks the manifest, exact host match and permissions, rejects development files and scans for fixture strings. The release has a single content script matching `https://www.swcombine.com/*` and asks only for `storage`. Every study, its adapter and its keyboard handlers are excluded at build time. The release inspection checks for their absence, the bundled typeface and the three local scenes. It rejects any raster picture in the content script.

## What still needs direct evidence

The table above names what nobody has seen yet. In order of value to a player:

1. **The game's answers.** Every screen shows the notice that the game puts at the top of a page. The review pressed nothing, so the tests invent these answers.
2. **Full lists.** Several pages of items or ships, tags, damage and filters. If a list can't be read, Items and Ships keep the game's own table.
3. **Offers in the market**, bids and prices. These pages have no screen of their own.
4. **One row of each inventory list** beside Items and Ships, such as a droid or a facility. A row that doesn't have the expected shape keeps the game's own table.
5. **Production** and Faction.

A look in an approved tab is best. For an offline example, provide a minimal fragment: headings, the active tab, one ordinary row, one row with a warning and the start of the action area. Preserve nesting, classes and field types. Use invented text, identifiers, destinations and values, and strip scripts, tokens and hidden inputs. Never provide a saved authenticated page, request trace or browser profile.
