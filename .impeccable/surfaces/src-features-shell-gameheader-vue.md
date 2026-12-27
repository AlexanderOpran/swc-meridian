---
version: 1
slug: "src-features-shell-gameheader-vue"
primary_target: "src/features/shell/GameHeader.vue"
related_targets: ["src/adapters/game-shell.ts","src/styles/shell.css","src/styles/game-header.css","src/integration/shell.ts","src/features/shell/StationMark.vue"]
---

# Shared navigation

Mode: Operate. The player moves between nearby equipment, party controls and owned assets. The game decides what is available here.

## Direction contract

**THESIS** A working ship’s directory. Keep the current activity in view and distinguish nearby equipment from the full inventory.

**OWN-WORLD** Retain Sounding and Daywatch, the game’s banner, alert strip and native artwork. Sea glass marks a single active bearing on the quick links.

**STORY** Recognize the current destination, unfold Navigate, find a route by task or label, follow the original destination. Escape returns to the opener without changing the game.

**FIRST VIEWPORT** The native alert and account strip stays above a full-width 96px bridge with a visible ship and planetary sunrise. Beside the Meridian mark sit four activity shortcuts, Navigate and Captain’s Log. Compact screens give destinations a second row. Fold only verified, empty decorative layers. Leave every meaningful game control intact.

**FORM** Extend the drydock identification sheet, grounded direction 3, seed:766fe513e17568f4. The compass turns as the directory opens. A fixed place for the active screen connects inventory, control and reference.

**FINISH** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Motion and polish

- **Focal moment** When Navigate opens, the compass sweeps from the ship heading to an open arc and a short sweep of starlight crosses the orbital horizon. The directory is usable on the first frame.
- **Continuity** Every room, ship, item and crew shortcut keeps its own silhouette in the directory. Active bearing, hover and keyboard focus are separate states. The destination text never moves.
- **Feedback** Ink plates brighten under the cursor. The bearing locks to the active station. Close and Escape restore focus to the compass. Search understands both Control and Position.
- **Budget** No ambient loops, live canvas, simulated telemetry or waiting for the animation. One 540ms sequence on disclosure, 160ms details. The still state at reduced motion is complete.
