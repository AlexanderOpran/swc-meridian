import type { Goal, LocationModel, Passage, Room, Side, Way } from '../features/location/model'
import { headings, sides } from '../features/location/model'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, localKeys, wordsOf } from './controls'
import { plainLink } from './navigation'
import { readPageNav } from './page-nav'
import { keys, labelOf, pressOf, sightsOf } from './sights'

const walker = '.ui-auto-room-movement[data-dest-room]'
/** Turns pixel positions into grid steps. Null when the distances don't share one step. */
function stepsOf(values: readonly number[]): number[] | null {
  const sorted = [...new Set(values)].toSorted((a, b) => a - b)
  const low = sorted[0] ?? 0
  const pitch = Math.min(...sorted.slice(1).map((value, index) => value - (sorted[index] ?? 0)))
  const steps = values.map((value) => (sorted.length > 1 ? (value - low) / pitch : 0))
  return steps.every((step) => Math.abs(step - Math.round(step)) < 0.1)
    ? steps.map(Math.round)
    : null
}

/**
 * Reads Room Travel: the deck plan, the compass, the named rooms and who is nearby. Refuses it when
 * the plan can't be read or the player's room has no name.
 */
export function bindLocation(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .cockpit_layout')
  const root = roots[0]
  if (!root || roots.length > 1 || !root.querySelector('#room_map .roommap')) return null
  const key = localKeys()
  const { readAction, actionsIn, lists } = sightsOf(key)
  const roomKey = (id: string) => key('room ' + id)

  function readGoals(): Goal[] {
    const list = root?.querySelector('#subviews .move_to_links')
    return Array.from(list?.querySelectorAll<HTMLElement>(walker) ?? []).flatMap((link) => {
      const label = labelOf(link)
      const id = link.dataset.destRoom
      if (!list || !label || !id || concealed(link, list)) return []
      const { enabled, press } = pressOf(link, list)
      return [{ key: key('goal ' + id), label, room: roomKey(id), enabled, walk: press }]
    })
  }

  /** Null when the rooms don't lie on one even grid or not exactly one is the player's. */
  function readPlan(map: Element, name: string, goals: readonly Goal[]) {
    const tiles = Array.from(map.querySelectorAll<HTMLElement>(':scope > .room'))
    const columns = stepsOf(tiles.map(({ style }) => parseFloat(style.left)))
    const rows = stepsOf(tiles.map(({ style }) => parseFloat(style.top)))
    const sizes = new Set(tiles.map(({ style }) => `${style.width} ${style.height}`))
    if (!columns || !rows || sizes.size !== 1) return null
    const rooms: (Room & { doors: Map<Side, boolean> })[] = []
    for (const [index, tile] of tiles.entries()) {
      const id = /^room_(\d+)$/u.exec(tile.id)?.[1]
      const [x, y] = [columns[index], rows[index]]
      if (!id || x === undefined || y === undefined) return null
      const overlay = tile.querySelector<HTMLElement>(`:scope > ${walker}`)
      if (overlay && overlay.dataset.destRoom !== id) return null
      const use = tile.querySelector<HTMLImageElement>('.roomtypeoverlay')?.alt ?? ''
      const here = !!tile.querySelector('.you_are_here')
      const step = overlay && pressOf(overlay, tile)
      const doors = new Map<Side, boolean>()
      for (const door of tile.querySelectorAll<HTMLImageElement>('img.door'))
        for (const side of sides)
          if (door.classList.contains(side)) doors.set(side, /OpenDoor\b/u.test(door.src))
      rooms.push({
        key: roomKey(id),
        column: x,
        row: y,
        name: here
          ? name
          : (goals.find((goal) => goal.room === roomKey(id))?.label ??
            use.replace(/\s*overlay$/iu, '').trim()),
        here,
        near: overlay?.dataset.instant === '1',
        enabled: !here && !!step?.enabled,
        walk: () => step?.press(),
        doors,
      })
    }
    const at = new Map(rooms.map((room) => [`${room.column} ${room.row}`, room]))
    if (at.size !== rooms.length || rooms.filter(({ here }) => here).length !== 1) return null
    const passages = new Map<string, Passage>()
    for (const room of rooms)
      for (const [side, open] of room.doors) {
        const [dx, dy] = headings[side]
        const next = at.get(`${room.column + dx} ${room.row + dy}`)
        if (!next) continue
        const [a, b] = room.key < next.key ? [room.key, next.key] : [next.key, room.key]
        const id = `${a}-${b}`
        // Both rooms can draw the same door. The passage is open only when both show it open.
        passages.set(id, { id, a, b, open: open && (passages.get(id)?.open ?? true) })
      }
    return {
      columns: Math.max(...columns) + 1,
      rows: Math.max(...rows) + 1,
      rooms,
      passages: [...passages.values()],
    }
  }

  function readCompass() {
    const compass = root?.querySelector('#room_map_compass')
    const ways = Array.from(compass?.querySelectorAll<HTMLElement>(walker) ?? []).flatMap(
      (arrow): Way[] => {
        const word = /\bcompass_([a-z]+)/u.exec(arrow.className)?.[1]
        const id = arrow.dataset.destRoom
        if (!compass || !word || !id || concealed(arrow, compass)) return []
        const { enabled, press } = pressOf(arrow, compass)
        return [
          {
            side: sides.find((side) => side === word) ?? null,
            label: word.charAt(0).toUpperCase() + word.slice(1),
            room: roomKey(id),
            enabled,
            walk: press,
          },
        ]
      },
    )
    const forks = Array.from(
      compass?.querySelectorAll<HTMLElement>('.js-compass-arrow[data-direction]') ?? [],
      (arrow) => arrow.dataset.direction ?? '',
    ).filter(Boolean)
    return { ways, forks }
  }

  function read(): LocationModel | null {
    if (!root?.isConnected) return null
    const maps = root.querySelectorAll('#room_map .roommap')
    const [map] = maps
    const around = root.querySelector('#room_map .room_map_container_entity')
    const label = around?.querySelector(':scope > div > strong')
    const name = wordsOf(label)
    if (!map || maps.length > 1 || !name) return null
    const goals = readGoals()
    const plan = readPlan(map, name, goals)
    const here = plan?.rooms.find((room) => room.here)
    if (!plan || !here) return null
    const room = label?.parentElement?.querySelector('img') ?? null
    const craft = around?.querySelector<HTMLImageElement>(':scope > div > a[href] > img') ?? null
    const page = craft?.closest('a')
    const about = wordsOf(root.querySelector('#room_map .room_map_description'))
    const side = root.querySelector('#subviews')
    const own = Array.from(side?.children ?? []).filter((part) => !part.matches('.move_to, br'))
    return {
      title: 'Room Travel',
      place: [],
      notice: null,
      nav: readPageNav(root).flatMap((menu) => {
        // The plan already offers these rooms.
        const links = menu.links.filter(
          (link) =>
            !goals.some(
              (goal) => link.label.toLowerCase() === 'move to ' + goal.label.toLowerCase(),
            ),
        )
        return links.length ? [{ ...menu, links }] : []
      }),
      here: {
        key: here.key,
        name,
        about: /^no description set\.?$/iu.test(about) ? '' : about,
        paint: room && painterOf(room, true),
      },
      craft: craft?.alt.trim()
        ? {
            name: craft.alt.trim(),
            href: page && plainLink(page) ? page.href : '',
            paint: painterOf(craft, true),
          }
        : null,
      floor: wordsOf(map.querySelector(':scope > .roommapfloor')),
      ...plan,
      ...readCompass(),
      goals,
      actions: side ? own.flatMap((part) => ownActions(part, side)) : [],
      notes: own
        .filter((part) => !part.matches(keys))
        .map(wordsOf)
        .filter(Boolean),
      party: wordsOf(root.querySelector('#cockpit_party_info')),
      lists: lists(root.querySelector('#vision_summary')),
    }
  }

  const ownActions = (part: Element, side: Element) =>
    part instanceof HTMLElement && part.matches(keys)
      ? (readAction(part, side) ?? [])
      : actionsIn(part)

  return { root, read }
}
