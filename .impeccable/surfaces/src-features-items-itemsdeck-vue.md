---
version: 1
slug: "src-features-items-itemsdeck-vue"
primary_target: "src/features/items/ItemsDeck.vue"
related_targets: ["src/adapters/items.ts","src/styles/item-deck.css","src/styles/items.css","src/styles/checks.css"]
---

# Personal inventory

Mode: Operate. The player's equipment, location, current selection and next decision lead. The same instrument should feel at home on a starship across both watch conditions.

## Direction contract

**THESIS** A working equipment manifest. Read the gear by its artwork and name, inspect it without mutating its state, return to that exact row.

**OWN-WORLD** Sounding is the default dark watch. Daywatch adapts the same hierarchy for daylight. A compass needle marks the current bearing. The artwork appears behind a short optical sighting motion with a little displaced starlight.

**STORY** Find, check, compare, examine, record. Selection is physical and immediate. A successful local save settles with a check. Only the game confirms gameplay outcomes.

**FIRST VIEWPORT** Preserve the game's alerts and artwork. Lead with verified inventory routes, selection scope and search. Put status next to each subject. Leave editing and assignments in the native form.

**FORM** Extend the drydock identification sheet, grounded direction 3, seed:766fe513e17568f4. The player chose Sounding (study 1) and Daywatch (study 4). Pin artwork and particulars beside the manifest when its seven columns have room. Reflow narrow tables and show particulars above them. Escape returns to the opener.

**FINISH** Verify real structure through the approved tab, then test both themes, keyboard paths, motion, contrast and dense states on fictional equipment.

## Animation and delight

The player should feel the sight lock onto a piece of equipment they recognize while the rest of the hold stays within reach.

- **Focal moment** When the inspected object changes, the bearing settles behind it and eleven specks of starlight scatter toward the edge. Never replay it for a checkbox change, a search or a message update.
- **Continuity** Keep readable text, controls and selection immediate. As the player steps between objects, keep the corresponding row visible and put the keyboard back where it started on Escape.
- **Feedback** A pressed native checkbox seats its mark, the selection count registers the change and a successful private save signs off with a short check stroke. No game result is simulated.
- **Budget** Use one bounded CSS sequence lasting at most 710 ms. No idle loops, sound or WebGL. At reduced motion show the final art, bearing, selection and success state immediately.
