# Meridian

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

A Chromium Manifest V3 extension built with WXT, Vue 3, strict TypeScript and CSS. One project also hosts the local preview. Keep the adapters portable.

## Users

Star Wars Combine players managing equipment and ships during long sessions. A player needs to recognize an item at a glance, identify a vessel among similarly named ships, compare locations, check warnings and return to the same place after consulting a private note.

## Product Purpose

Give the player a dependable way to answer “Where am I?”, “Which assets will this affect?” and “What changed?”. Success means they can recognize their current activity, find nearby equipment or owned assets, inspect one object while keeping a different set checked, and return from the Captain’s Log with their place, selection and unsaved form values intact.

## Positioning

An unofficial, reversible interface that works alongside the game. SWC owns the actions, their consequences and the data. Meridian owns presentation and a private notebook on this device. The native interface is one switch away.

## Operating Context

Players use a desktop browser, compact windows, touch or a keyboard. At narrow widths and high zoom they still need a clear route back to the list. Review of signed-in screens is limited to a player-approved tab. The player operates all game controls. Development and automated checks use separate fictional equipment and ships.

## Capabilities and Constraints

- Share the bridge across activities. A player on Equipment needs Room Travel and Party at hand. A player managing assets needs the other inventories. Show only destinations present in the game. Keep alerts and account controls in their original places.
- Keep links, forms, costs, confirmations, disabled states and server responses connected to the original game. Distinguish the inspected object from every object checked for a game action.
- Create, edit, find, delete and export local notes. Only an extension page may display real note text. Labels are manual until a non-sensitive, stable identifier is verified.
- Keep the master switch, visual changes and personal tools independently reversible. Leave ambiguous markup usable and unchanged.
- No automation, additional game requests, telemetry, traffic changes, account collection or API access. Preserve meaningful game artwork and status conventions.

## Brand Commitments

Meridian should feel like a precise instrument on a working starship. Give the player a sense of handling real equipment. Recognizable artwork and the original bearing mark carry the game's identity. A selection should feel tactile, an inspection should bring the object into focus, and a successful local save should feel certain. Keep the name and emblem replaceable.

Three themes, three materials, one layout. Nightwatch is the default: ink blue, warm ivory and sea glass, tactile and calm for long sessions. Daywatch is for bright rooms: layered whites, crisp type, deep teal and clear warnings. Eclipse is the most technical: cut graphite, precise violet light and colored station glyphs. A player who switches finds every item in the same spot. Keep item and ship artwork from SWC in play. Use plain placeholders in the fictional preview.

Keep details beside the object being examined. Let the player hover for a quick look, pin a reading, step through warnings or compare visible choices. Zoom and small screens need the same actions within reach. Search should orient the player across both activities and the gear on the current page.

## Evidence on Hand

The pages behind Items, Equipment, Ships, Character, Room Travel, Ground Travel, Scanner, Weapons Targeting, Weapons Overview, Cockpit, Travel Planner, Party, Messages, Personal Events and the first page of the Market were read in the player's own tab, with the player's permission. The adapters follow what was found there. The account was new, so full lists, damage, faction ownership and the game's answers to most actions remain unseen. Production has no evidence yet and stays in development builds. The [game map](docs/game-map.md) connects these activities to the broader game. Only fictional content appears in the preview and shared images.

## Product Principles

1. Show scope before action. A warning belongs beside what it affects.
2. Preserve the player's place and work through every reversible change.
3. Be explicit about missing information. Never invent game state.
4. Keep private work local and separate from the page.
5. Reward progress through truthful, responsive feedback. Give the art room to breathe and avoid inventing rewards or outcomes.

## Accessibility & Inclusion

Target WCAG 2.2 AA for extension surfaces. Support keyboard use, visible focus, Escape and focus return, 200% zoom, touch targets, reduced motion and legible long names. Pair color with words or shape. No essential information requires hovering. Motion is brief, interruptible and silent. Reduced motion retains selection marks and meaningful state changes.
