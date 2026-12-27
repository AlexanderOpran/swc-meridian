---
name: 'Meridian'
description: 'Sounding and Daywatch for the ship’s directory, working manifests and private Captain’s Log.'
colors:
  ink: '#0b151e'
  deep: '#08111a'
  panel: '#121f2b'
  field: '#101e28'
  raised: '#172b37'
  rule: '#263c48'
  edge: '#334e5d'
  control: '#667f92'
  text: '#f4f2e9'
  soft: '#c7d7e1'
  dim: '#9eb4c2'
  accent: '#86dfc7'
  hover: '#b7efdf'
  accent-ink: '#102b26'
  selected: '#16343b'
  checked: '#11252c'
  warn: '#ffc17a'
  warning-bg: '#30291f'
  danger: '#ff9a94'
  danger-ink: '#381611'
  danger-hover: '#ffbeb9'
  nav: '#0b151e'
  nav-copy: '#c7d7e1'
  nav-current: '#86dfc7'
  nav-sub: '#9eb4c2'
  nav-button: '#16343b'
  nav-line: '#417474'
  check-line: '#849dab'
  check-fill: '#86dfc7'
  check-ink: '#102b26'
  daywatch-ink: '#f8f9f6'
  daywatch-deep: '#e9efec'
  daywatch-panel: '#fff'
  daywatch-field: '#fff'
  daywatch-raised: '#e6efee'
  daywatch-rule: '#d8e0de'
  daywatch-edge: '#bdd0ce'
  daywatch-control: '#758c8a'
  daywatch-text: '#152d32'
  daywatch-soft: '#30484d'
  daywatch-dim: '#536b70'
  daywatch-accent: '#076a66'
  daywatch-hover: '#124845'
  daywatch-accent-ink: '#fff'
  daywatch-selected: '#ddf0ed'
  daywatch-checked: '#eaf3f0'
  daywatch-warn: '#a84111'
  daywatch-warning-bg: '#fff4e8'
  daywatch-danger: '#ac3430'
  daywatch-danger-ink: '#fff'
  daywatch-danger-hover: '#862622'
  daywatch-nav: '#133536'
  daywatch-nav-copy: '#d6e5e3'
  daywatch-nav-current: '#a7f2dc'
  daywatch-nav-sub: '#c3d4d2'
  daywatch-nav-button: '#224748'
  daywatch-nav-line: '#5e8682'
  daywatch-check-line: '#6d8784'
  daywatch-check-fill: '#096b66'
  daywatch-check-ink: '#fff'
typography:
  bridge-wordmark:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '24px'
    fontWeight: 560
    lineHeight: 1.15
    letterSpacing: '-0.035em'
  quick-link:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 500
    lineHeight: 1.3
  directory-heading:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '16px'
    fontWeight: 550
    lineHeight: 1.2
    letterSpacing: '0'
  directory-link:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 450
    lineHeight: 1.45
  ship-heading:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '30px'
    fontWeight: 550
    lineHeight: 1.2
    letterSpacing: '-0.025em'
  item-heading:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '28px'
    fontWeight: 550
    lineHeight: 1.2
    letterSpacing: '-0.024em'
  inspector-title:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '24px'
    fontWeight: 550
    lineHeight: 1.2
    letterSpacing: '-0.024em'
  item-name:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '17px'
    fontWeight: 600
    lineHeight: 1.45
  ship-name:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '16px'
    fontWeight: 550
    lineHeight: 1.4
  body:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.45
  table-label:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '14px'
    fontWeight: 500
    lineHeight: 1.45
  item-data:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.45
  button:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 500
    lineHeight: 1.35
  button-primary:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '15px'
    fontWeight: 600
    lineHeight: 1.35
  note:
    fontFamily: "'Meridian Plex', 'Segoe UI', sans-serif"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.7
rounded:
  control: '6px'
  daywatch-control: '5px'
  panel: '10px'
  track: '18px'
spacing:
  tight: '4px'
  icon: '8px'
  controls: '12px'
  columns: '16px'
  inset: '18px'
  gutter: '22px'
  sections: '24px'
components:
  button-primary:
    rounded: '{rounded.control}'
    padding: '8px 14px'
    backgroundColor: '{colors.accent}'
    textColor: '{colors.accent-ink}'
    typography: '{typography.button-primary}'
  button-primary-hover:
    backgroundColor: '{colors.hover}'
  button-secondary:
    rounded: '{rounded.control}'
    padding: '8px 14px'
    backgroundColor: '{colors.field}'
    textColor: '{colors.soft}'
    typography: '{typography.button}'
  button-secondary-hover:
    textColor: '{colors.text}'
  button-quiet:
    rounded: '{rounded.control}'
    padding: '6px 8px'
    textColor: '{colors.soft}'
    typography: '{typography.button}'
  button-icon:
    rounded: '{rounded.control}'
    size: '36px'
    padding: '6px 8px'
    textColor: '{colors.soft}'
  button-quiet-hover:
    backgroundColor: '{colors.raised}'
    textColor: '{colors.accent}'
  button-danger:
    rounded: '{rounded.control}'
    padding: '8px 14px'
    backgroundColor: '{colors.danger}'
    textColor: '{colors.danger-ink}'
    typography: '{typography.button-primary}'
  button-danger-hover:
    backgroundColor: '{colors.danger-hover}'
  search:
    backgroundColor: '{colors.field}'
    textColor: '{colors.text}'
    typography: '{typography.body}'
    rounded: '{rounded.control}'
    height: '40px'
    padding: '0 12px 0 38px'
  navigation:
    backgroundColor: '{colors.nav}'
    textColor: '{colors.nav-copy}'
    typography: '{typography.quick-link}'
    padding: '10px 8px'
  navigation-current:
    textColor: '{colors.nav-current}'
  navigation-log:
    backgroundColor: '{colors.nav}'
    textColor: '{colors.nav-copy}'
    typography: '{typography.button}'
    padding: '8px 12px'
    rounded: '{rounded.control}'
  directory:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.soft}'
    padding: '16px clamp(14px, 2cqi, 32px)'
  directory-link:
    textColor: '{colors.soft}'
    typography: '{typography.directory-link}'
    padding: '6px'
    rounded: '{rounded.control}'
  directory-link-current:
    backgroundColor: '{colors.selected}'
    textColor: '{colors.accent}'
  directory-link-hover:
    backgroundColor: '{colors.raised}'
    textColor: '{colors.accent}'
  checkbox:
    size: '32px'
    rounded: '{rounded.control}'
    padding: '0'
  checkbox-checked:
    backgroundColor: '{colors.check-fill}'
    textColor: '{colors.check-ink}'
    size: '20px'
  preference-switch:
    width: '100%'
    padding: '18px 0'
    textColor: '{colors.text}'
  inspector:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.text}'
    rounded: '{rounded.panel}'
---

# Design System: Meridian

## Overview

**Creative North Star** “A working starship manifest”

The ship’s directory and the manifest share a bearing mark. Look along the bridge for the current destination, then down the left edge of the list for the object under inspection. Follow a row from its artwork through its name, location and warning. Fine horizontal rules and aligned figures keep the next row in view.

Sounding is the default dark watch. Daywatch brings the same controls into daylight. Both keep a dark bridge and side rail, with a ship above the sunlit horizon. A brief sweep of light crosses the horizon when the directory opens. The ship stays still.

**Key Characteristics**

- Labeled shortcuts and a searchable directory above the working area.
- Compact rows with room for names to wrap.
- A bearing for inspection and a checkbox for action.
- Recognizable artwork with a quiet, stationary frame once it settles.
- Scope and warnings beside the controls they affect.

## Colors

The names below follow `src/styles/tokens.css`. Unprefixed tokens describe Sounding. Their `daywatch-` counterparts serve the same roles in the light theme.

### Primary

Sea glass becomes deep teal in Daywatch. Use `accent` for links, focus, checks on saved notes and the primary action, with `accent-ink` on filled buttons. Use `check-fill` behind a tick or dash. The bridge and native rail keep pale `nav-current` on dark `nav` in both themes. The open directory follows the page palette.

**The Bearing Rule.** The triangle points up to the current shortcut and right to the inspected row. The stronger `selected` tint follows inspection. A tick inside the native checkbox identifies a selection for action. The quieter `checked` tint supports the tick. Both states can occupy one row.

### Secondary

Amber in Sounding and burnt orange in Daywatch draw attention to a warning. Keep its words with the affected status. Use `warning-bg` behind scope notices and storage conflicts.

### Tertiary

Reserve coral or brick for errors and destructive actions. Pair a filled confirmation with `danger-ink` and keep Cancel available beside it.

### Neutral

Use `ink` for the page, `panel` for the inspector and `field` for inputs. The `rule` color separates rows, `edge` outlines a panel and `control` outlines a field. Give names the strongest text, ordinary data `soft` and supporting facts `dim`. Keep game status art legible on Daywatch with its dark circular backing.

## Typography

Meridian Plex is the bundled Latin variable face of IBM Plex Sans, with Segoe UI and sans-serif fallbacks. Tabular figures align counts, coordinates and capacities. The hierarchy uses small steps in size and weight so long names can wrap within their column.

### Hierarchy

- **Bridge** pairs the wordmark with the game name below it. Quick links place an icon above each label. Their text steps down to 14px below 1150px and 13px below 410px of header width.
- **Directory** groups use sentence case. The current link increases to weight 600. Below 550px, headings and links step down to 15px and 14px.
- **Page headings** use the ship and item heading roles. Compact views step down to 26px for ships, 25px for items and 23px for the log.
- **Inspector titles** lead the pinned particulars. Inline item names scale with their container (`clamp(22px, 3cqi, 30px)`).
- **Row names** carry the strongest weight within each record. Keep the ship class below the name and align both past the thumbnail, even after a wrap.
- **Labels and data** use sentence case for Meridian controls and preserve the game’s wording in native cells. Keep numeric measures right aligned in the wide ship table. The log gives the note body extra leading for sustained reading.

**The Label Placement Rule.** Use column headings above aligned data. When rows reflow, put Location and Status above their item values and Cargo and Hull just before their ship values. In a side inspector, align labels left and values right. In inline item details, put each label above its value.

## Layout

Use tight gaps within a control, 10–12px between related controls and 16–24px between working areas. Both wide tables use 9px by 10px body cell padding before local adjustments. Let long words break and rows grow.

### Shared game shell

Keep the game’s top menu and alerts above the full-width bridge. On wide screens, align the wordmark, quick links, Navigate and Captain’s Log in one row at least 96px tall. Limit the panorama in `src/assets/shipyard.webp` to 1400px and darken it behind the labels, including long names such as Raw Materials.

Measure the bridge by its own width. Below 970px, shorten Captain’s Log to Log. Below 850px, put the wordmark and Log in a 72px row above a separate row of shortcuts at least 62px tall. Below 370px, show at most three destinations alongside Navigate and keep the current one visible.

Open the directory in the flow of the page. Wide layouts use at least 138px per column. A group with more than six links spans two columns. Below 970px, use two groups across with one list per group. Give each link at least 40px of height, rising to 44px below 550px or on coarse pointers.

The native frame responds to the viewport. The top menu wraps at 920px and below. At 800px and below, the rail and game content share one column. Keep native frame rules in `src/styles/shell.css`. The bridge has its own shadow root with base and header styles from `src/styles/bridge.css`.

### Items

Measure the game’s content column after the native rail takes its share. When that column reaches 1160px in a recognized shell, pin one inspector alongside the list (`clamp(300px, 23vw, 388px)`, 16px gap, sticky 12px from the top). In a narrower column, open details above the form. Comparison always uses the inline space.

The table and the deck have independent container queries. Keep seven columns from 810px up, tightening the cells below 930px. Below 810px, reflow each row into four tracks. Below 600px, use three tracks with the location and status underneath. Below 720px, let search flex beside Compare. Below 590px, put both controls under the heading and counts.

### Ships in the fictional preview

The fleet preview centers the register within 1664px, with at least 32px gutters on wide screens. The inspector occupies `clamp(340px, 27vw, 432px)` and sticks 16px from the top. Gutters step down to 22px at 1240px and 16px at 760px.

At 1099px and below, inspection replaces the list and begins with Back to ships. At 760px and below, the row puts identity between the checkbox and inspection button, followed by system and status, then cargo and hull. Below 370px, stack the filters.

### Captain’s Log and settings

The log centers up to 1200px of content. An independently scrolling index (`minmax(290px, 31%)`) shares a single frame with the editor. At 760px and below, show one pane at a time and keep a route back to a draft. The settings popup fits within 360px and its theme options wrap when their 126px minimum no longer fits.

## Elevation & Depth

Use flat fields and one-pixel seams for the register. Keep shadows local to artwork and moving parts. A confirmation dialog dims the page with `rgb(2 8 15 / 70%)`.

### Shadow Vocabulary

- **Object shadow** follows the transparent silhouette with `drop-shadow(0 13px 10px rgb(1 5 10 / 48%))` in Sounding and `drop-shadow(0 10px 9px rgb(4 44 35 / 21%))` in Daywatch.
- **Checkbox recess** uses `inset 0 2px 4px rgb(8 22 26 / 33%)` in Sounding and `inset 0 1px 3px rgb(56 89 82 / 10%)` in Daywatch. Sounding adds two fine inset edges when checked.

### Motion

**The Stillness Rule.** Run the horizon sweep once when Navigate opens and the sight once when inspected artwork appears or changes. Keep the text and controls available throughout. Finish in 710ms or less and leave the scene still.

The compass turns 45° over 280ms. A 480ms stroke follows the horizon and the starlight fades out by 540ms. Hover and focus lift shortcut icons 2px while their labels stay in place. Reduced motion skips the sweep and lift.

The canvas settles from 90% scale in 300ms. The bearing turns from −38° in 530ms. Six near specks disperse over 560ms. Five farther specks start 50ms later and disperse over 660ms. The circular scale rests at 32% opacity behind the object. Checkbox and count updates leave the artwork in place.

Controls use `160ms cubic-bezier(0.16, 1, 0.3, 1)`. An enabled button moves down 1px on press. The checkbox face compresses to 88% in 80ms. A changed selection count settles over 160ms, and the log draws its receipt check over 240ms. With reduced motion, show the final shapes and messages immediately.

## Shapes

Keep rows square. Round controls by theme and use the panel radius on pinned inspectors, the log and dialogs. A 2px line and a 5px triangle mark the current destination. The triangle turns toward the inspected row at its left edge.

Both icon families use a 24-unit grid, round caps and joins, and `currentColor`. Keep functional names on the controls and hide decorative paths from assistive technology.

- **Destinations** use the original silhouettes in `src/features/shell/stations.ts`. Layer a 1.55-unit outline with 8% fill, a 1.35-unit seam and a solid facet. Render at 27px on the bridge, 23px on compact shortcuts, the rail and Log, and 21px in the directory.
- **Actions** use the unfilled paths in `src/ui/icons.ts` with 1.75-unit strokes, normally at 18px.
- **Emblem** uses the 40-unit grid of `src/assets/mark.svg`. Render it at 40px on the bridge, 32px below 550px and 34px elsewhere.

## Components

### Navigation

Use only recognized destinations present in the game’s menus. Personal inventory favors Ships, Vehicles, Items and Droids. Elsewhere favor Room Travel, Equipment, Party and Items. A current destination outside that set takes the third slot. Keep Equipment under Control and Items under Personal inventory.

Hover and focus brighten a shortcut and reveal its underline. The current shortcut keeps its triangle when Navigate opens. Echo the current destination with a bearing in the directory and an underline in the native menu. Retain the game’s links and counts. Replace a category sprite only when its class and destination match. Fold the known empty scenery only after the bridge renders.

Navigate focuses **Find a destination**. Group matches under Control, Personal inventory, Manage and Community. Match words against labels and group names, including Position for Control. Enter or Down Arrow in the field focuses the first result. Offer Clear search when no routes match. Close or Escape inside the header clears the query and returns focus to Navigate. Keep the game form and its own search intact.

### Actions

When personal tools are enabled, frame Captain’s Log at the far end of the bridge. Keep its full accessible name on compact screens. Show Opening… while the extension responds and point to the browser toolbar if opening fails.

Use filled primary buttons for saving notes, outlined secondary buttons for ordinary actions and quiet buttons for returning or stepping. Hover changes the fill or outline. Disabled buttons dim and lose their press response. A 2px focus outline normally sits 3px outside the control, 2px in the native item area. Keep focus inside tight navigation links and log rows where required.

### Search, selection and settings

Search sits beside the counts in a bordered field. Give the input an accessible name and leave 38px for its leading icon. Item search underlines matches in place. Ship filters narrow the visible list. Report hidden checks near the affected actions and preserve the game’s own selection notice.

Center a 20px checkbox face inside the native 32px target. Use a dash for mixed state, a dashed outline for disabled state and the native appearance in forced colors. On coarse pointers or at widths up to 760px, make the target 40px by 44px. Shared extension buttons and search controls use a 44px minimum height on coarse pointers or at widths up to 600px.

Settings put the switch label above its hint, with the track at the right edge. The 16px thumb travels 16px. Keep the theme name and its Dark or Light description together beside the radio.

### Inspection and artwork

Keep Inspect beside the equipment image and use a named chevron at the end of a ship row. Place stepping and return controls above the image, the name and type below it in a pinned view, then the facts and optional log action. Preserve the opener and scroll position for return. Let native editors handle their own Escape key.

Draw only the image or canvas already present in the row. `src/integration/paint.ts` preserves its aspect ratio without a new request or pixel readback. Omit the artwork area when the source is missing. Sounding uses `src/assets/orbit.svg` behind the sight. Daywatch uses pale concentric rings.

The fictional equipment and fleet sheets in `preview/assets` belong to the local preview. The ship manifest and its separate slim navigation are fixture-only. A recognized game frame can show the shared bridge independently of any inventory table.

### Private notes

Keep the title and optional manual label above the writing area. Put the receipt and Save note together in the footer. Surface write errors beside the draft and let the player resolve a conflict by reloading or saving a copy. Keep private note content inside the extension.

## Do's and Don'ts

### Do:

- **Do** keep the current destination and Navigate labeled at compact widths.
- **Do** keep the 2px focus outline visible as layouts reflow.
- **Do** show selection scope in words beside the affected action.
- **Do** preserve the game’s artwork, original controls, notices and disabled states.

### Don't:

- **Don't** replace an unfamiliar game icon or hide a banner that contains controls.
- **Don't** change a checkbox when the player opens an inspector.
- **Don't** replay the 11 specks on a count change or run an idle animation.
- **Don't** infer a fleet total from one page or simulate a game confirmation.
