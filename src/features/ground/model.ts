import type { PageLink } from '../../adapters/page-nav'
import type { Reading } from '../../integration/screens'
import type { SightGroup, SightList, Spot, Stance } from '../location/model'

export type { Spot, Stance } from '../location/model'

/** An icon that the game puts on a square, with its side. */
export interface Contact {
  readonly key: number
  readonly at: Spot
  readonly name: string
  readonly stance: Stance
  /** The game's icon as a CSS `background-image`. */
  readonly image: string
}

/** An exchange of fire between two squares. */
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
  /** Side of one square in the terrain picture, in pixels. */
  readonly pitch: number
  readonly contacts: readonly Contact[]
  readonly here: Spot | null
  /** Area in sensor range. Empty if the page states none. */
  readonly seen: readonly Patch[]
  /** The route of a walk under way, from the player to its end. */
  readonly path: readonly Spot[]
  readonly shots: readonly Shot[]
  readonly bursts: readonly Spot[]
}

/** One coordinate field of the game's form. `set` writes to it at once. */
export interface Axis {
  readonly min: number
  readonly max: number
  /** Reads the live field, because typing changes no markup that an observer could see. */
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

/** A walk under way, with the page's own text. */
export interface Trip {
  readonly text: string
  /** The page's text before the time. */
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
  /** Links to targeting and the scanner during a fight, taken from the page's menu. */
  readonly calls: readonly PageLink[]
}

export const same = (a: Spot | null | undefined, b: Spot | null | undefined) =>
  !!a && !!b && a.x === b.x && a.y === b.y

export const words = ({ x, y }: Spot) => `${x}, ${y}`

/** The game's range: the straight distance, rounded down. */
export const rangeOf = (from: Spot, to: Spot) =>
  Math.floor(Math.hypot(to.x - from.x, to.y - from.y))

const threat: Readonly<Record<Stance, number>> = { enemy: 0, neutral: 1, other: 2, friend: 3 }

/** Enemies first, then neutrals, unknown sides and friends. Within a side the nearest comes first. */
export function byThreat(contacts: readonly Contact[], here: Spot | null): readonly Contact[] {
  const far = ({ at }: Contact) => (here ? Math.hypot(at.x - here.x, at.y - here.y) : 0)
  return contacts.toSorted((a, b) => threat[a.stance] - threat[b.stance] || far(a) - far(b))
}

/** A group ranks by its most hostile member. */
const stanceOf = (group: SightGroup) =>
  Math.min(...group.sights.map(({ mark }) => threat[mark?.stance ?? 'other']), threat.friend)

/** Sorts the scanner's lists by threat. Equal groups keep the page's order. */
export function inOrder(lists: readonly SightList[]): readonly SightList[] {
  const least = (list: SightList) => Math.min(...list.groups.map(stanceOf), threat.friend)
  return lists
    .map((list) => ({ ...list, groups: list.groups.toSorted((a, b) => stanceOf(a) - stanceOf(b)) }))
    .toSorted((a, b) => least(a) - least(b))
}

/** SVG path around the area in sensor range, without lines between its squares. */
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

/** One line of text for each exchange of fire. */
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

/** Describes a square: who is on it and how far away it is. */
export function reading(map: GroundMap, spot: Spot): string {
  const here = same(spot, map.here)
  const names = map.contacts.filter(({ at }) => same(at, spot)).map(({ name }) => name)
  const range = map.here && !here ? `Range ${rangeOf(map.here, spot)}` : ''
  return [here ? 'You are here' : '', ...names, range].filter(Boolean).join(', ')
}
