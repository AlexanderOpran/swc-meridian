import type { Control } from '../../adapters/controls'
import type { Fact, Meter } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { GroundMap } from '../ground/model'

/** The page's own link, with the window that the page opens it in. */
export interface Way {
  readonly href: string
  readonly target: string
}

/** One line of a list on the page, such as “Owner: Aster Vale”. */
export interface Line extends Fact {
  readonly way: Way | null
}

/** One line of the location, from the sector inward: “Planet: Aster Vale (7, 9)”. */
export interface Spot {
  readonly label: string
  readonly name: string
  /** “7, 9”. Empty when the page gives no coordinates. */
  readonly at: string
  readonly way: Way | null
}

export interface Voyage {
  /** “Reaching surface of Aster Vale” */
  readonly text: string
  /** “in 41 Minutes 15 Seconds”, as the game last wrote it. */
  readonly time: string
  readonly destination: string
}

export interface Ship {
  readonly name: string
  readonly type: string
  readonly id: Line | null
  readonly people: readonly Line[]
  /** Squadron and infantry, in the page's own figures. */
  readonly crowd: readonly Line[]
  readonly paint: Painter | null
}

/** A card of the page. Every row is one of its own: bars, or words where it has no bar. */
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
  /** What a picture says about the ship, such as “Repulsors”. */
  readonly marks: readonly Line[]
  readonly weapons: readonly Weapon[]
}

/** One picture on the map. Its place and size count in squares. */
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
  /** “Planet: Aster Vale” */
  readonly title: string
  readonly columns: number
  readonly rows: number
  readonly tiles: readonly Tile[]
  /** The edge of what the sensors reach, on a sheet of `scope` units. */
  readonly reach: string
  readonly scope: string
}

export type Sight =
  | { readonly kind: 'window'; readonly layers: readonly Painter[] }
  | { readonly kind: 'map'; readonly chart: Chart }
  /** The same map as in Ground Travel, as long as the craft is down there. */
  | { readonly kind: 'ground'; readonly title: string; readonly map: GroundMap }

export interface Field {
  readonly label: string
  /** Read from the original each time. Typing there changes no markup that could be observed. */
  readonly value: string
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly min: string
  readonly max: string
  readonly enabled: boolean
  /** The browser sends no form that holds a value it finds wrong, and it says so nowhere. */
  readonly valid: boolean
  readonly type: (value: string) => void
  readonly settle: (value: string) => void
  /** One choice in one go, as from a list. */
  readonly choose: (value: string) => void
}

export type Depth = 'sector' | 'system' | 'planet' | 'surface' | 'ground'

/** One line of the plan: two coordinates, a list, or both. */
export interface Level {
  readonly depth: Depth
  readonly label: string
  readonly x: Field | null
  readonly y: Field | null
  readonly list: Field | null
  /** The name in the list, but only while it stands for the typed coordinates. */
  readonly name: string
}

export interface Setting {
  readonly title: string
  readonly field: Field
  readonly note: string
}

export interface Planner {
  readonly title: string
  /** Space, atmosphere or ground. The page shows other fields for each. */
  readonly travel: Field
  readonly levels: readonly Level[]
  /** Fields that the page hides for this kind of travel. It sends them all the same. */
  readonly spare: readonly Field[]
  /** Each one draws another map. */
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
  /** Lines of the page that have no other place here, in its own words. */
  readonly notes: readonly string[]
  /** What this view leaves to the original page, by name. */
  readonly elsewhere: readonly string[]
  readonly sight: Sight | null
  /** The page has a picture or a map that can't be read. */
  readonly unseen: boolean
  readonly cards: readonly Card[]
  readonly planner: Planner | null
}

const titled = (cards: readonly Card[], pattern: RegExp) =>
  cards.find(({ title }) => pattern.test(title))
export const conditionOf = (cards: readonly Card[]) => titled(cards, /^ship stats/iu)
export const cargoOf = (cards: readonly Card[]) => titled(cards, /^cargo/iu)
export const armsOf = (cards: readonly Card[]) => titled(cards, /^weapons/iu)

/** Hull, shields and ionic capacity can be lost in a fight. The others say how the ship moves. */
export const isGuard = ({ label }: Row) => /^(?:hull|shields?|ionic)\b/iu.test(label)

export interface Load {
  readonly label: string
  readonly meter: Meter
  /** “30 T”, from the page's own second bar. */
  readonly left: string
}

/** “Used Weight Capacity” and “Remaining Weight Capacity” are two bars for one hold. */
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

/** “250 / 250” in two parts, so the first one can lead. */
export function figure(text: string): { now: string; max: string } {
  const [now = '', max = ''] = text.split(/\s*\/\s*/u)
  return max ? { now, max } : { now: text, max: '' }
}

/** “(13, 13)” without its brackets, where the coordinates stand alone. */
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

/** The craft's own square, when the map shows the planet it is at. */
export function hereOn(chart: Chart, spots: readonly Spot[]): Square | null {
  const at = spots.findIndex(({ label }) => same(label, 'planet'))
  const planet = spots[at]
  const [x, y] = spots[at + 1]?.at.split(',') ?? []
  return planet?.name && same(chart.title, `Planet: ${planet.name}`) ? squareOf(x, y, chart) : null
}

/** What the form holds at one moment. Every word about the destination comes from here. */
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
  /** What is missing or out of range, one line each. */
  readonly gaps: readonly {
    readonly field: Field
    readonly words: string
    /** The browser would keep the form back. An empty line is for the game to answer. */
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

/** The square that the plan leads to, when the map shows its planet. */
export function goalOn(chart: Chart, { levels }: Draft): Square | null {
  const planet = levels.find(({ depth }) => depth === 'planet')
  const surface = levels.find(({ depth }) => depth === 'surface')
  if (!planet?.name || !surface || !same(chart.title, `Planet: ${planet.name}`)) return null
  return squareOf(surface.x, surface.y, chart)
}

/** The two fields for a square on the ground, while the plan stays where the craft is. */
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

/** The plan in the order of the location lines, from the system inward. Numbers without a name stay numbers. */
export function targetOf({ levels }: Draft): readonly Spot[] {
  return levels.flatMap(({ depth, name, x, y }) => {
    if (depth === 'sector' || (!x && !y)) return []
    const label = `${depth.slice(0, 1).toUpperCase()}${depth.slice(1)}`
    return [{ label, name, at: `${x || '–'}, ${y || '–'}`, way: null }]
  })
}
