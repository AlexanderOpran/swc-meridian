# Impeccable critique of Meridian

## Current shell and owned Items

The [game brief](game-ui-brief.md) defines the player journey and visual references. Two independent reviews used the running fictional game in Chromium. One followed the player's actions and scored usability. The other inspected source, element geometry, optical alignment and rendering. We tested the actual extension separately with Playwright.

The first reviewer scored this iteration **34/40** after ten corrections. Players could use the shape of the screen to remember where an item was. Eclipse’s locations held a stable left-to-right order, and the placement of gear in Sounding and Daywatch stayed consistent within each shelf. The remaining friction came from discovering how to pin details, identifying which checks entered a comparison and reading the item counter while paging by keyboard. All three received further corrections. The score belongs to the reviewed state.

| What the player tried                   | Problem found                                                                                                    | Verified change                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Read a long warning at high zoom        | The actual warning could sit below the fold.                                                                     | Status comes first, with more room for text on short displays. All four reasons were visible in the repeated-tap test.              |
| Browse inventory routes and return      | The inventory arrow expanded the whole game menu. Escape sometimes lost the opener.                              | The scoped categories open in place. Escape returns to the precise menu trigger or link.                                            |
| Find a place or a piece of gear         | A one-character search could miss items. The destination picker repeated one icon and lost its label on a phone. | Both searches match short queries. Matching place marks survive filtering, and compact touch layouts keep a visible label.          |
| Examine a third object with two checked | The hover view omitted pin instructions and the comparison title left the scope ambiguous.                       | The cue names Inspect. The comparison states the visible count. Native actions retain their own selection and hidden-count notices. |
| Review successive warnings              | Reflow moved Next. The keyboard ring crowded the count. Tab could reach controls behind the sheet.               | Stable controls, an inset focus ring and return to the opener at the panel boundary.                                                |
| Check gear without losing place         | On a phone the first and second checks shifted the next target by 36 and 50px.                                   | Compact controls reserve a stable line. Browser tests also check the first target at 845, 1024, 1166, 1366 and 1680px.              |
| Change to Daywatch                      | The daylight rim was missing from an intermediate build.                                                         | The daylight asset is bundled locally and checked alongside the two dark horizons during ZIP inspection.                            |

### Measurements

The independent visual pass reviewed 15 possible alignment issues and found no material misalignment. Optical measurements yielded no candidates. The rendered detector raised 53 flags. Thirty concerned the fictional charge bars, six concerned the hidden fixture artwork, nine concerned native menus and eight concerned line spacing. We retained the original controls, allowed the sample bars their own colors and increased the line height of long names. Source review flagged the move to Inter and a pre-existing detail in the separate Log. The current [design system](../DESIGN.md) records the font decision.

### Finish review

**Ship for the two corrections reviewed in the verdict pass.** The independent reviewer found that a hover reading could jump across an item when pinned. At 1440 × 900 the left edge went from x1096 to x400. The new preview and pinned reading are both 360px wide and remain at x400. The same check held on the other side at 1920 and below the gear at 670. The reviewer also verified the updated type, palette, location layouts and inspection behavior in the design guide. This verdict covers fictional views and documentation.

## Archive of the initial build

Two independent reviewers worked from the fictional Items screen, Ships manifest and Captain’s Log. One evaluated the design and player journeys. The other measured the rendered pages and checked source and accessibility evidence. This review records the first working build before the fixes. [Verification](verification.md) covers the finished build.

**28/40 · Good.** The strongest interaction was choosing a ship and seeing the bearing settle behind its hull. The weakest was following Actions after a filter hid a checked item. The warning stayed several screens above the controls.

### Priority issues

1. **F1** Let the player read the native selection warning again at the point of action. A test with two visible checks showed three selected in the form.
2. **F2** Explain Select all before activation. In the damaged-hull example the three visible rows were part of a 23-ship action.
3. **F3** Preserve warning priority in detail and comparison. A player should recognize maintenance instructions as quickly there as in the list.
4. **F4** Keep keyboard focus on Next while paging. The second Enter previously took the player back to the list.
5. **F5** Preserve the note editor’s caret on save. The first character after Ctrl+S previously went into the title.

### Heuristics

| H   | Heuristic                | Score | Findings for the next point                         |
| --- | ------------------------ | ----: | --------------------------------------------------- |
| 1   | Status visibility        |     3 | F1, F3, F11, F15                                    |
| 2   | Familiar player language |     4 | SWC terms, names and units matched player decisions |
| 3   | User control             |     3 | F4, F5, F10                                         |
| 4   | Consistency              |     3 | F3, F8, F16, F20                                    |
| 5   | Error prevention         |     2 | F1, F2, F5                                          |
| 6   | Recognition              |     3 | F6, F9, F13                                         |
| 7   | Efficiency               |     2 | F4, F7, F8                                          |
| 8   | Visual hierarchy         |     3 | F6, F12, F17, F21                                   |
| 9   | Error recovery           |     3 | F14, F15                                            |
| 10  | Help at the point of use |     2 | F2, F9, F14                                         |

### Cognitive load and player journeys

Five of eight load checks failed on Items. The header, side rail, repeated native controls and Meridian links competed with the equipment. Scope was hard to retain while scrolling. Grouping and step-by-step inspection already helped. Keep the game’s controls intact and make the first item easier to reach.

- A keyboard player needed 32 Tabs to reach the first inspection. Paging and saving then disrupted their place.
- A quartermaster comparing damaged ships had to repeat the search after leaving comparison.
- On a compact display the player saw a selection warning, jumped to Actions and lost both the count and warning.
- An equipment custodian checking a rebreather saw a clear maintenance warning in the list. Its urgency disappeared during inspection.

The strongest moments were recognizable art, a tactile checkbox, the short sighting sequence and the saved checkmark. The work should feel like identifying equipment aboard a ship. Give deliberate actions the strongest feedback, keep text immediate and let the scene come to rest.

### All findings

| ID  |   P |   H | Where              | What                                  | Fix                                                                |
| --- | --: | --: | ------------------ | ------------------------------------- | ------------------------------------------------------------------ |
| F1  |   1 |   5 | Items actions      | Hidden selection out of sight         | Repeat visible native scope beside controls and label local counts |
| F2  |   1 |   5 | Ship selection     | Select all includes hidden ships      | Show native reach before the click and by actions                  |
| F3  |   1 |   1 | Item details       | Warnings lose priority                | Carry explicit warning semantics, symbol and text                  |
| F4  |   1 |   3 | Item paging        | Enter exits on a second press         | Retain step focus and handle endpoints                             |
| F5  |   1 |   3 | Log save           | Continued typing edits the title      | Preserve field, caret and selection                                |
| F6  |   2 |   8 | Items              | Equipment starts too low              | Combine tool rows when space allows                                |
| F7  |   2 |   7 | Ship inspection    | Inspector is many Tabs away           | Move keyboard focus to the panel on inspection                     |
| F8  |   2 |   4 | More               | New links precede their trigger       | Put them next in Tab order                                         |
| F9  |   2 |   6 | Item search        | Matches can look like the checked set | Give the intersection explicitly                                   |
| F10 |   2 |   3 | Ship comparison    | Previous filter disappears            | Restore query and status                                           |
| F11 |   2 |   1 | Narrow ship view   | Selected state is hidden              | Show checked state in details                                      |
| F12 |   2 |   8 | Item rows          | Tall rows and mixed alignment         | Center columns and pair art with Inspect                           |
| F13 |   2 |   6 | Item navigation    | Long Tab path                         | Add a focused skip control                                         |
| F14 |   2 |   9 | Log draft          | A label alone leaves Save disabled    | Explain the missing title or body                                  |
| F15 |   2 |   1 | Compact Log        | Delete feedback disappears            | Keep one shared status visible                                     |
| F16 |   2 |   4 | Daywatch           | Pale native glyph lacks contrast      | Back the preserved glyph with a dark surface                       |
| F17 |   3 |   8 | Empty Items        | Zero state repeats                    | Keep the native message                                            |
| F18 |   3 |   8 | Log height         | Unnecessary page scroll               | Fit notebook to remaining space                                    |
| F19 |   3 |   1 | Demo Log           | Save wording implies durable storage  | Identify a preview-only save                                       |
| F20 |   2 |   4 | Search and Inspect | Both use the same stripe              | Differentiate matches from the active bearing                      |
| F21 |   3 |   4 | Log gutters        | Header and notebook edges drift       | Align their widths and gutters                                     |
| F22 |   3 |   4 | Motion preferences | Button color transitions persist      | Gate transitions on motion preference                              |

### Measurement notes

The original source scan found the inspection stripe and a genuine divider between notebook panes. The divider belongs to the layout. Twelve URL scans flagged four visible orbital textures and two views of that divider. The independent reviewer also inspected ten alignment candidates from 1,906 pairs. Only the Log gutter differences warranted correction. Optical measurement reported no candidates across 143 pairs. Two transient contrast findings in 41 accessibility scans prompted the motion preference fix. These numbers describe the diagnostic pass.

### Shared navigation review

The player chose Sounding and Daywatch and asked for a stronger sense of place across activities. A second pair of reviewers tested the shared navigation on the fictional Items and Equipment pages. They used keyboard journeys, computed styles, hit areas and layout measurements. The **29/40** score describes the shell before polish. Reviewers found eleven P2 issues and three P3s. No critical or high priority issues were identified.

| Finding | What a player experiences after polish                                                                                                   |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| F1      | Search for either Control or Position to find nearby activities.                                                                         |
| F2      | Point at a category or its count separately. The two native links can lead to different views.                                           |
| F3      | Recognize the same custom hull, cargo case or room hatch across the rail, shortcuts and directory. Unknown sprites retain their artwork. |
| F4      | Tab through the compact rows in visual order, starting with Log after the native alerts.                                                 |
| F5      | A single search result keeps a comfortable width on a large display.                                                                     |
| F6      | On a phone, the game menu wraps and empty scenery gives way to the shipyard. The first item fits in the initial view.                    |
| F7      | The Log button shows an opening state without changing the positions of its neighbors.                                                   |
| F8      | An opening failure appears next to the button, above any directory results.                                                              |
| F9      | The directory explains how to reach the first match and how to leave.                                                                    |
| F10     | A bearing and brighter color show the current destination while other links stay quiet.                                                  |
| F11     | The compass turns and starlight sweeps across the horizon once as Navigate opens. The search field accepts input immediately.            |
| F12     | The top menu and alert links have more room for a fingertip.                                                                             |
| F13     | Inventory and Help keep their native destinations with larger hit areas.                                                                 |
| F14     | Close follows the search field in keyboard order. Escape restores focus to Navigate.                                                     |

A finish review caught two more details. Hovering another inventory category could compete with the current one. The pale Daywatch rules pulled attention away from the links. The active row now keeps the only underline and the stronger tint. Rules use the dark navigation palette in both themes. Independent review of the revised [Sounding](images/rail-hover-sounding.png) and [Daywatch](images/rail-hover-daywatch.png) states confirmed both fixes.

The [verification record](verification.md) separates review of fictional task flows from structural inspection of the signed-in game. The scores above are diagnostic and have not been recalculated after the fixes.
