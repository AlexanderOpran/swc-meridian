import type { Meter } from '../../adapters/swc'
import type { Reading } from '../../integration/screens'
import type { Painter } from '../../integration/paint'

/** A link or a button of the page. A link has an `href`, a button uses `press`. */
export interface Action {
  readonly key: number
  readonly label: string
  /** The game's own tooltip. */
  readonly note: string
  readonly href: string
  readonly enabled: boolean
  readonly press: () => void
  /** Removes someone, such as Kick Passenger. */
  readonly grave: boolean
}

export interface Room {
  readonly key: number
  readonly column: number
  readonly row: number
  /** Name or type of the room. Empty for most rooms of the map. */
  readonly name: string
  readonly here: boolean
  /** The game reaches it in one step. */
  readonly near: boolean
  /** False if the page's map has no control for this room. */
  readonly enabled: boolean
  readonly walk: () => void
}

/** A door between two neighboring rooms, by room key. */
export interface Passage {
  readonly id: string
  readonly a: number
  readonly b: number
  /** True if the map draws the door open. A door without that mark may be locked. */
  readonly open: boolean
}

export type Side = 'north' | 'east' | 'south' | 'west'

/** One arrow of the game's compass. */
export interface Way {
  readonly side: Side | null
  readonly label: string
  readonly room: number
  readonly enabled: boolean
  readonly walk: () => void
}

/** A room from the page's “Move to” links. They work from anywhere. */
export interface Goal {
  readonly key: number
  readonly label: string
  readonly room: number
  readonly enabled: boolean
  readonly walk: () => void
}

/** A square of a ground map, counted from the upper left. */
export interface Spot {
  readonly x: number
  readonly y: number
}

export type Stance = 'friend' | 'enemy' | 'neutral' | 'other'

export interface Mark {
  readonly label: string
  readonly stance: Stance
  /** The game's name for the color of the mark, such as “cyan”. */
  readonly shade: string
}

export interface MarkChoice extends Mark {
  readonly press: () => void
}

export interface Fact {
  readonly label: string
  readonly value: string
  readonly href: string
}

/** One row of the page's lists of what is visible: a person, a creature or a craft. */
export interface Sight {
  readonly key: number
  readonly name: string
  readonly href: string
  readonly paint: Painter | null
  readonly mark: Mark | null
  readonly marks: readonly MarkChoice[]
  /** Text without a label, usually race and profession. */
  readonly kind: string
  readonly facts: readonly Fact[]
  readonly meters: readonly (Meter & { readonly label: string })[]
  readonly actions: readonly Action[]
}

export interface SightGroup {
  readonly key: number
  readonly name: string
  /** The page's count beside the name, such as “2/13”. */
  readonly count: string
  /** The group's square, if the page states one. */
  readonly at: Spot | null
  readonly sights: readonly Sight[]
  /** Number of rows that could not be read. The screen points to the original page for them. */
  readonly unread: number
}

export interface SightList {
  readonly key: number
  readonly title: string
  /** Text that the page shows instead of or beside the rows. */
  readonly notes: readonly string[]
  readonly groups: readonly SightGroup[]
}

export interface LocationModel extends Reading {
  readonly here: {
    readonly key: number
    readonly name: string
    readonly about: string
    readonly paint: Painter | null
  }
  /** The craft or building around the rooms. */
  readonly craft: {
    readonly name: string
    readonly href: string
    readonly paint: Painter | null
  } | null
  readonly floor: string
  readonly columns: number
  readonly rows: number
  readonly rooms: readonly Room[]
  readonly passages: readonly Passage[]
  readonly ways: readonly Way[]
  /** Directions where the game's compass leads to more than one room. */
  readonly forks: readonly string[]
  readonly goals: readonly Goal[]
  readonly actions: readonly Action[]
  readonly notes: readonly string[]
  readonly party: string
  readonly lists: readonly SightList[]
}

/** The shortest route, both ends included. Uses closed doors only if no open route exists. */
export function wayTo(passages: readonly Passage[], from: number, to: number): readonly number[] {
  const search = (doors: readonly Passage[]) => {
    const before = new Map<number, number | null>([[from, null]])
    for (const room of before.keys())
      for (const { a, b } of doors) {
        const next = a === room ? b : b === room ? a : null
        if (next !== null && !before.has(next)) before.set(next, room)
      }
    if (!before.has(to)) return null
    const way = [to]
    for (let at = before.get(to); typeof at === 'number'; at = before.get(at)) way.unshift(at)
    return way
  }
  return search(passages.filter(({ open }) => open)) ?? search(passages) ?? []
}

/** The color of a bar. Only health and hull turn to a warning, because a shield recharges. */
export function toneOf(label: string, percent: number): '' | 'hurt' | 'grave' | 'charge' {
  if (!/^(?:hp|hull)?$/iu.test(label)) return 'charge'
  return percent <= 25 ? 'grave' : percent <= 60 ? 'hurt' : ''
}

export const doorways = (count: number) => (count === 1 ? '1 doorway' : `${count} doorways`)

export const headings: Readonly<Record<Side, readonly [number, number]>> = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
}
export const sides = ['north', 'west', 'east', 'south'] as const

/** The direction from one room to a direct neighbor, or null. */
export function sideOf(from: Room, to: Room): Side | null {
  return (
    sides.find((side) => {
      const [x, y] = headings[side]
      return from.column + x === to.column && from.row + y === to.row
    }) ?? null
  )
}

/** The next room in a direction, for the arrow keys. Rooms off the straight line cost more. */
export function roomTowards(rooms: readonly Room[], from: Room, side: Side): Room | undefined {
  const [dx, dy] = headings[side]
  let best: { room: Room; cost: number } | undefined
  for (const room of rooms) {
    const [x, y] = [room.column - from.column, room.row - from.row]
    const ahead = x * dx + y * dy
    if (ahead <= 0) continue
    const cost = ahead + 2.5 * Math.abs(x * dy + y * dx)
    if (!best || cost < best.cost) best = { room, cost }
  }
  return best?.room
}

export function matching(sights: readonly Sight[], query: string): readonly Sight[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  if (!terms.length) return sights
  return sights.filter(({ name, kind, facts, mark }) => {
    const text = [name, kind, mark?.label ?? '', ...facts.map(({ value }) => value)]
      .join('\n')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}
