import type { Meter } from '../../adapters/swc'
import type { Reading } from '../../integration/screens'
import type { Painter } from '../../integration/paint'

/** Something of the page to press or to follow. It either has an address or a press. */
export interface Action {
  readonly key: number
  readonly label: string
  /** What the game says about it on hover. */
  readonly note: string
  readonly href: string
  readonly enabled: boolean
  readonly press: () => void
  /** It sends someone away. */
  readonly grave: boolean
}

export interface Room {
  readonly key: number
  readonly column: number
  readonly row: number
  /** The room's name or its use. The map leaves most rooms without one. */
  readonly name: string
  readonly here: boolean
  /** The game walks there in one step. */
  readonly near: boolean
  /** False where the map has no way to press the room. */
  readonly enabled: boolean
  readonly walk: () => void
}

/** A door between two rooms that stand next to each other. */
export interface Passage {
  readonly id: string
  readonly a: number
  readonly b: number
  /** The map draws an open door. Of any other door it says no more than that it is there. */
  readonly open: boolean
}

export type Side = 'north' | 'east' | 'south' | 'west'

/** One arrow of the compass. */
export interface Way {
  readonly side: Side | null
  readonly label: string
  readonly room: number
  readonly enabled: boolean
  readonly walk: () => void
}

/** A room that the page lists by name, wherever the player is. */
export interface Goal {
  readonly key: number
  readonly label: string
  readonly room: number
  readonly enabled: boolean
  readonly walk: () => void
}

/** A square of a map. */
export interface Spot {
  readonly x: number
  readonly y: number
}

export type Stance = 'friend' | 'enemy' | 'neutral' | 'other'

export interface Mark {
  readonly label: string
  readonly stance: Stance
  /** The game's own word for the shade, such as “cyan”. */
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

/** Someone or something that the player can see. */
export interface Sight {
  readonly key: number
  readonly name: string
  readonly href: string
  readonly paint: Painter | null
  readonly mark: Mark | null
  readonly marks: readonly MarkChoice[]
  /** Race and profession, or whatever else the page writes without a label. */
  readonly kind: string
  readonly facts: readonly Fact[]
  readonly meters: readonly (Meter & { readonly label: string })[]
  readonly actions: readonly Action[]
}

export interface SightGroup {
  readonly key: number
  readonly name: string
  /** What the page adds in brackets, such as “2/13”. */
  readonly count: string
  /** Where the group stands on the map, if the page says so. */
  readonly at: Spot | null
  readonly sights: readonly Sight[]
  /** Rows of another shape. The original page has them. */
  readonly unread: number
}

export interface SightList {
  readonly key: number
  readonly title: string
  /** What the page writes there instead of a list, or next to it. */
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
  /** The craft or building that the rooms belong to. */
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
  /** Directions in which the game's compass offers a choice of rooms. */
  readonly forks: readonly string[]
  readonly goals: readonly Goal[]
  readonly actions: readonly Action[]
  readonly notes: readonly string[]
  readonly party: string
  readonly lists: readonly SightList[]
}

/** The rooms from here to there through the fewest doors, both ends included. */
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

export const doorways = (count: number) => (count === 1 ? '1 doorway' : `${count} doorways`)

export const headings: Readonly<Record<Side, readonly [number, number]>> = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
}
export const sides = ['north', 'west', 'east', 'south'] as const

/** Where a room lies from another one, if it is in a straight line next to it. */
export function sideOf(from: Room, to: Room): Side | null {
  return (
    sides.find((side) => {
      const [x, y] = headings[side]
      return from.column + x === to.column && from.row + y === to.row
    }) ?? null
  )
}

/** The nearest room in that direction, for the arrow keys. */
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
