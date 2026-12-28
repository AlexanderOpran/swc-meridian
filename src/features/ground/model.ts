import type { PageLink } from '../../adapters/page-nav'
import type { Reading } from '../../integration/screens'
import type { SightGroup, SightList, Spot, Stance } from '../location/model'

export type { Spot, Stance } from '../location/model'

/** One picture that the game puts on a square: somebody or something, and whose side it is on. */
export interface Contact {
  readonly key: number
  readonly at: Spot
  readonly name: string
  readonly stance: Stance
  /** The game's own picture, ready for a style. */
  readonly image: string
}

/** Two squares that fire at each other. */
export interface Shot {
  readonly from: Spot
  readonly to: Spot
}

export interface Patch extends Spot {
  readonly width: number
  readonly height: number
}

export interface GroundMap {
  readonly columns: number
  readonly rows: number
  readonly ground: string
  /** The side of one square in the picture of the ground, in pixels. */
  readonly pitch: number
  readonly contacts: readonly Contact[]
  readonly here: Spot | null
  /** What the sensors reach. Empty when the page says nothing about it. */
  readonly seen: readonly Patch[]
  /** The squares of a walk under way, from the player to where it ends. */
  readonly path: readonly Spot[]
  readonly shots: readonly Shot[]
  readonly bursts: readonly Spot[]
}

/** One coordinate of the game's own form. Whatever is chosen here stands there at once. */
export interface Axis {
  readonly min: number
  readonly max: number
  /** Read from the original each time. Typing there changes no markup that could be observed. */
  readonly value: string
  readonly set: (value: string) => void
}

export interface Walk {
  readonly x: Axis
  readonly y: Axis
  readonly label: string
  readonly enabled: boolean
  readonly press: () => void
}

/** A walk under way, in the page's own words. */
export interface Trip {
  readonly text: string
  /** What the page says before the time. */
  readonly joint: string
  readonly time: string
  readonly to: Spot | null
  readonly notes: readonly string[]
  readonly label: string
  readonly enabled: boolean
  readonly press: () => void
}

export interface Report {
  readonly key: number
  readonly title: string
  readonly when: string
  readonly place: string
  readonly href: string
}

export interface Condition {
  readonly label: string
  readonly value: string
  readonly good: boolean
}

export interface GroundModel extends Reading {
  readonly map: GroundMap
  readonly walk: Walk | null
  readonly trip: Trip | null
  readonly notes: readonly string[]
  readonly party: string
  readonly conditions: readonly Condition[]
  readonly reports: readonly Report[]
  readonly lists: readonly SightList[]
  /** The pages that a fight calls for, if the page's own menu has them. */
  readonly calls: readonly PageLink[]
}

export const same = (a: Spot | null | undefined, b: Spot | null | undefined) =>
  !!a && !!b && a.x === b.x && a.y === b.y

export const words = ({ x, y }: Spot) => `${x}, ${y}`

/** The game counts whole squares in a straight line. */
export const rangeOf = (from: Spot, to: Spot) =>
  Math.floor(Math.hypot(to.x - from.x, to.y - from.y))

const threat: Readonly<Record<Stance, number>> = { enemy: 0, neutral: 1, other: 2, friend: 3 }

/** Whoever may shoot comes first, and the nearest of them before the others. */
export function byThreat(contacts: readonly Contact[], here: Spot | null): readonly Contact[] {
  const far = ({ at }: Contact) => (here ? Math.hypot(at.x - here.x, at.y - here.y) : 0)
  return contacts.toSorted((a, b) => threat[a.stance] - threat[b.stance] || far(a) - far(b))
}

/** The sharpest side in a group speaks for all of it. */
const stanceOf = (group: SightGroup) =>
  Math.min(...group.sights.map(({ mark }) => threat[mark?.stance ?? 'other']), threat.friend)

/** The same rule for the lists of the scanner. Groups of one side keep the order of the page. */
export function inOrder(lists: readonly SightList[]): readonly SightList[] {
  const least = (list: SightList) => Math.min(...list.groups.map(stanceOf), threat.friend)
  return lists
    .map((list) => ({ ...list, groups: list.groups.toSorted((a, b) => stanceOf(a) - stanceOf(b)) }))
    .toSorted((a, b) => least(a) - least(b))
}

/** The edge of what the sensors reach, on every side where the next square is out of reach. */
export function outline(seen: readonly Patch[]): string {
  const squares = new Set<string>()
  for (const { x, y, width, height } of seen)
    for (let row = y; row < y + height; row++)
      for (let column = x; column < x + width; column++) squares.add(`${column} ${row}`)
  const edges: string[] = []
  for (const square of squares) {
    const [x = 0, y = 0] = square.split(' ').map(Number)
    if (!squares.has(`${x} ${y - 1}`)) edges.push(`M${x} ${y}h1`)
    if (!squares.has(`${x} ${y + 1}`)) edges.push(`M${x} ${y + 1}h1`)
    if (!squares.has(`${x - 1} ${y}`)) edges.push(`M${x} ${y}v1`)
    if (!squares.has(`${x + 1} ${y}`)) edges.push(`M${x + 1} ${y}v1`)
  }
  return edges.join('')
}

/** One sentence for each exchange. The player's own square goes by its name. */
export function fightLines({ shots, here }: GroundMap): string[] {
  const name = (spot: Spot) => (same(spot, here) ? 'your square' : words(spot))
  return [
    ...new Set(
      shots.map(({ from, to }) => {
        const [a, b] = same(to, here) ? [to, from] : [from, to]
        return same(a, b) ? `At ${name(a)}` : `Between ${name(a)} and ${words(b)}`
      }),
    ),
  ]
}

/** What stands on a square, for the line below the map. */
export function reading(map: GroundMap, spot: Spot): string {
  const here = same(spot, map.here)
  const names = map.contacts.filter(({ at }) => same(at, spot)).map(({ name }) => name)
  const range = map.here && !here ? `Range ${rangeOf(map.here, spot)}` : ''
  return [here ? 'You are here' : '', ...names, range].filter(Boolean).join(', ')
}
