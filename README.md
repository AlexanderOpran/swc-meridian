# Meridian

A browser extension that gives [Star Wars Combine](https://www.swcombine.com/) a new interface. It works in Chrome, Edge, Brave and other Chromium browsers.

SWC is played through long tables and forms. Meridian turns those pages into game screens. Your gear is grouped by where it lies, your party sits in its seats and your ship shows its course. The game underneath stays the same. Every button is still the game's own, and you can bring back the original page whenever you want.

![The Items screen in the Nightwatch theme, with gear grouped by location](docs/images/items-nightwatch.png)

|                                                                        |                                                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![Cockpit in the Nightwatch theme](docs/images/cockpit-nightwatch.png) | ![A fight on Ground Travel in the Eclipse theme](docs/images/ground-eclipse.png)          |
| ![Character in the Daywatch theme](docs/images/character-daywatch.png) | ![Equipment in the Nightwatch theme](docs/images/equipment-nightwatch.png)                |
| ![NPC Control in the Daywatch theme](docs/images/npcs-daywatch.png)    | ![Droids in the Eclipse theme, grouped by where they are](docs/images/droids-eclipse.png) |

All names, ships and items in these pictures are invented.

## What's in it

- **Sixteen screens**: Items, Character, Equipment, Party, NPC Control, Ships, Room Travel, Ground Travel, Scanner, Weapons Targeting, Weapons Overview, Cockpit, Travel Planner, Market, Messages and Events.
- **One ledger for everything you own**: vehicles, droids, NPCs, creatures, stations, facilities, cities, planets and raw materials open in the same view as your ships.
- **Three themes**: Nightwatch in ink blue, Daywatch in white and teal, Eclipse in graphite and violet.
- **Quick keys**: hold Alt and the bar on the left shows numbers. Alt+4 opens Items. Alt+K searches for everything else.
- **Personal Notes**: a private notebook that never leaves your browser.

All other pages keep the game's own layout, with more room, readable tables and the colors of your theme.

## Install

1. Download [meridian.zip](https://github.com/AlexanderOpran/swc-meridian/releases/latest/download/meridian.zip) and unzip it into a folder that can stay where it is.
2. Open `chrome://extensions`, `edge://extensions` or `brave://extensions`.
3. Switch on **Developer mode**.
4. Choose **Load unpacked** and pick that folder.
5. Open the game and play.

**To update**, download the ZIP again, put the new files into the same folder and press the reload button on Meridian's card. Your notes belong to that folder, so a different one starts empty. The [changelog](CHANGELOG.md) says what is new.

Meridian isn't in any browser store yet, so it can't update itself.

Themes and switches are behind the toolbar icon. **Meridian enabled** turns everything off and gives you the plain game back. If you want to remove the extension, export your notes first, because the browser deletes them with it.

## Build it yourself

You need Node 24.22.3 and pnpm 12.21.0.

```sh
pnpm install
pnpm run build
```

Load the folder `.output/chrome-mv3` as described above. To look at every screen without the game, start the preview:

```sh
pnpm run preview
```

Then open [127.0.0.1:4173/screens.html](http://127.0.0.1:4173/screens.html). You find every screen there in every theme, filled with invented characters, ships and items.

## Playing fair

[SWC's rules](https://www.swcombine.com/technical/disclaimer.php) (section 7) forbid automation and changed traffic. Meridian does neither. One press in Meridian is exactly one press on the page. It sends no requests of its own, doesn't use the game's API and collects nothing. It runs on `www.swcombine.com` only, and storage is the only permission it asks for.

Meridian is a fan project and not connected to SWC.

## Good to know

The screens were built with one new account. Things that take months of play, like a large fleet or a faction, have only been tested with invented data. If a page looks different from what Meridian expects, you see the game's own page instead. The [verification notes](docs/verification.md) list what has been seen in the real game and what hasn't.

## Working on it

Start with the [development guide](docs/development.md). The [design system](DESIGN.md) explains how things should look and behave, and the [game map](docs/game-map.md) shows how the game's pages belong together.

The typeface is [Inter](https://rsms.me/inter/).
