import type { Control } from '../../adapters/controls'
import type { Fact, Meter } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { GroundMap } from '../ground/model'

/** A link of the page with its target, because some of them open a new window. */
export interface Way {
  readonly href: string
  readonly target: string
}

/** A line such as “Owner: Aster Vale”. */
export interface Line extends Fact {
  readonly way: Way | null
}

/** A line of the location, such as “Planet: Aster Vale (7, 9)”. They run from the sector inward. */
export interface Spot {
  readonly label: string
  readonly name: string
  /** “7, 9”. Empty when the page gives no coordinates. */
  readonly at: string
  readonly way: Way | null
}

export interface Voyage {
  /** Such as “Reaching surface of Aster Vale”. */
  readonly text: string
  /** Such as “in 41 Minutes 15 Seconds”. The game counts it down, Meridian only copies it. */
  readonly time: string
  readonly destination: string
}

export interface Ship {
  readonly name: string
  readonly type: string
  readonly id: Line | null
  readonly people: readonly Line[]
  /** Squadron and infantry. */
  readonly crowd: readonly Line[]
  readonly paint: Painter | null
}

/** A row in a card of the page. It has bars or, where the page shows none, a text. */
export interface Row {
  readonly label: string
  readonly meters: readonly Meter[]
  readonly text: string
}
export interface Weapon {
  readonly name: string
  readonly count: string
  readonly facts: readonly Fact[]
  readonly paint: Painter | null
}
export interface Card {
  readonly title: string
  readonly way: Way | null
  readonly rows: readonly Row[]
  /** Titles of pictures that stand alone, such as “Repulsors”. */
  readonly marks: readonly Line[]
  readonly weapons: readonly Weapon[]
}

/** A picture on the map. Place and size are in squares. */
export interface Tile {
  readonly layer: 'ground' | 'site' | 'sign' | 'target'
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  /** A value for `background-image`. */
  readonly image: string
}
export interface Chart {
  /** Such as “Planet: Aster Vale”. */
  readonly title: string
  readonly columns: number
  readonly rows: number
  readonly tiles: readonly Tile[]
  /** SVG path around the area in sensor range. `scope` is its view box. */
  readonly reach: string
  readonly scope: string
}

export type Sight =
  | { readonly kind: 'window'; readonly layers: readonly Painter[] }
  | { readonly kind: 'map'; readonly chart: Chart }
  /** The map of Ground Travel, while the ship travels on the ground. */
  | { readonly kind: 'ground'; readonly title: string; readonly map: GroundMap }

export interface Field {
  readonly label: string
  /** Read from the original on every access, because typing there triggers no observer. */
  readonly value: string
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly min: string
  readonly max: string
  readonly enabled: boolean
  /** False when the browser would refuse to send the form because of this value. */
  readonly valid: boolean
  readonly type: (value: string) => void
  readonly settle: (value: string) => void
  /** Sets a value and fires `input` and `change`, as a choice from a list does. */
  readonly choose: (value: string) => void
}

export type Depth = 'sector' | 'system' | 'planet' | 'surface' | 'ground'

/** A line of the form: two coordinates, a list, or both. */
export interface Level {
  readonly depth: Depth
  readonly label: string
  readonly x: Field | null
  readonly y: Field | null
  readonly list: Field | null
  /** The name chosen in the list. Empty when the typed coordinates no longer belong to it. */
  readonly name: string
}

export interface Setting {
  readonly title: string
  readonly field: Field
  readonly note: string
}

export interface Planner {
  readonly title: string
  /** Space, atmosphere or ground. It decides which fields the page shows. */
  readonly travel: Field
  readonly levels: readonly Level[]
  /** Fields that the page hides for this kind of travel but still sends. */
  readonly spare: readonly Field[]
  /** The controls that switch the map. */
  readonly views: readonly Control[]
  readonly confirm: Control
  readonly reset: Control | null
  readonly busy: boolean
  readonly settings: readonly Setting[]
}

export interface CockpitModel extends Reading {
  readonly ship: Ship
  readonly spots: readonly Spot[]
  readonly voyage: Voyage | null
  /** Lines of the page that no other part of this model holds. */
  readonly notes: readonly string[]
  /** Names of the controls that only the original page has. */
  readonly elsewhere: readonly string[]
  readonly sight: Sight | null
  /** True when the page shows a view or a map that can't be read. */
  readonly unseen: boolean
  readonly cards: readonly Card[]
  readonly planner: Planner | null
}

const titled = (cards: readonly Card[], pattern: RegExp) =>
  cards.find(({ title }) => pattern.test(title))
export const conditionOf = (cards: readonly Card[]) => titled(cards, /^ship stats/iu)
export const cargoOf = (cards: readonly Card[]) => titled(cards, /^cargo/iu)
export const armsOf = (cards: readonly Card[]) => titled(cards, /^weapons/iu)

/** Rows about the condition of the ship. All others are about movement and sensors. */
export const isGuard = ({ label }: Row) => /^(?:hull|shields?|ionic)\b/iu.test(label)

export interface Load {
  readonly label: string
  readonly meter: Meter
  /** Such as “30 T”. */
  readonly left: string
}

/** Joins the page's two bars for one hold, “Used Weight Capacity” and “Remaining Weight Capacity”. */
export function loadsOf(card: Card): { loads: readonly Load[]; rest: readonly Row[] } {
  const loads: Load[] = []
  const rest: Row[] = []
  const nameOf = ({ label }: Row, word: string) =>
    label.toLowerCase().startsWith(word) ? label.slice(word.length).trim() : ''
  for (const row of card.rows) {
    const [meter] = row.meters
    const left = nameOf(row, 'remaining ')
    if (left && card.rows.some((other) => nameOf(other, 'used ') === left)) continue
    const used = nameOf(row, 'used ')
    const twin = card.rows.find((other) => used && nameOf(other, 'remaining ') === used)
    if (meter)
      loads.push({
        label: used || row.label,
        meter,
        left: twin?.meters[0]?.text ?? twin?.text ?? '',
      })
    else rest.push(row)
  }
  return { loads, rest }
}

/** Splits “206 / 220” so that the first number can stand out. */
export function figure(text: string): { now: string; max: string } {
  const [now = '', max = ''] = text.split(/\s*\/\s*/u)
  return max ? { now, max } : { now: text, max: '' }
}

/** Removes the brackets of “(13, 13)”. */
export const bare = (text: string) => text.replace(/^\((.*)\)$/u, '$1')

export interface Square {
  readonly x: number
  readonly y: number
}

function squareOf(x: string | undefined, y: string | undefined, chart: Chart): Square | null {
  const square = { x: x?.trim() ? Number(x) : NaN, y: y?.trim() ? Number(y) : NaN }
  const inside = (value: number, count: number) =>
    Number.isInteger(value) && value >= 0 && value < count
  return inside(square.x, chart.columns) && inside(square.y, chart.rows) ? square : null
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The square of the ship. Null when the map shows another place. */
export function hereOn(chart: Chart, spots: readonly Spot[]): Square | null {
  const at = spots.findIndex(({ label }) => same(label, 'planet'))
  const planet = spots[at]
  const [x, y] = spots[at + 1]?.at.split(',') ?? []
  return planet?.name && same(chart.title, `Planet: ${planet.name}`) ? squareOf(x, y, chart) : null
}

/** A copy of all values in the form at one moment. */
export interface Draft {
  readonly travel: string
  readonly levels: readonly {
    readonly depth: Depth
    readonly label: string
    readonly name: string
    readonly x: string
    readonly y: string
    readonly list: string
  }[]
  /** What is missing or out of range. */
  readonly gaps: readonly {
    readonly field: Field
    readonly words: string
    /** True when the browser wouldn't send the form. An empty field is left to the game. */
    readonly stops: boolean
  }[]
}

function gapOf(field: Field | null): string {
  if (!field) return ''
  const { label, value, min, max } = field
  if (!value.trim()) return `${label} is empty.`
  const number = Number(value)
  const low = min !== '' && number < Number(min)
  const high = max !== '' && number > Number(max)
  if (low || high) return `${label} goes from ${min} to ${max}.`
  return Number.isInteger(number) ? '' : `${label} takes a whole number.`
}

export function draftOf({ travel, levels, spare }: Planner): Draft {
  const pairs = levels.flatMap(({ x, y }) => [x, y])
  return {
    travel: travel.value,
    levels: levels.map(({ depth, label, name, x, y, list }) => ({
      depth,
      label,
      name,
      x: x?.value ?? '',
      y: y?.value ?? '',
      list: list?.value ?? '',
    })),
    gaps: [...pairs, ...spare.filter(({ valid }) => !valid)].flatMap((field) => {
      const words = gapOf(field)
      return field && words ? [{ field, words, stops: !field.valid }] : []
    }),
  }
}

/** The square of the destination. Null when the map shows another planet. */
export function goalOn(chart: Chart, { levels }: Draft): Square | null {
  const planet = levels.find(({ depth }) => depth === 'planet')
  const surface = levels.find(({ depth }) => depth === 'surface')
  if (!planet?.name || !surface || !same(chart.title, `Planet: ${planet.name}`)) return null
  return squareOf(surface.x, surface.y, chart)
}

/** The two ground fields, but only while the plan is for the surface square where the ship is. */
export function footing(spots: readonly Spot[], { levels }: Draft, planner: Planner) {
  const level = (depth: Depth) => levels.find((one) => one.depth === depth)
  const at = (label: string) => spots.find((spot) => same(spot.label, label))
  const [planet, surface] = [level('planet'), level('surface')]
  const here =
    !!planet?.name &&
    same(planet.name, at('planet')?.name ?? '') &&
    !!surface &&
    bare(at('surface')?.at ?? '') === `${surface.x}, ${surface.y}`
  const { x, y } = planner.levels.find(({ depth }) => depth === 'ground') ?? {}
  return here && x?.enabled && y?.enabled ? { x, y } : null
}

/** The destination from the system inward, in the form of the location lines. */
export function targetOf({ levels }: Draft): readonly Spot[] {
  return levels.flatMap(({ depth, name, x, y }) => {
    if (depth === 'sector' || (!x && !y)) return []
    const label = `${depth.slice(0, 1).toUpperCase()}${depth.slice(1)}`
    return [{ label, name, at: `${x || '–'}, ${y || '–'}`, way: null }]
  })
}
