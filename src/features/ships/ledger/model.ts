import type { Control, Notice } from '../../../adapters/controls'
import type { Load } from '../../screens/load'
import { listed } from '../../screens/words'

/** The original checkbox. It is read on demand, because no observer reports a changed property. */
export interface Check {
  readonly on: () => boolean
  readonly enabled: boolean
  readonly press: () => void
}

/** A link or a button of the page that belongs to one entry. */
export interface Step {
  readonly id: string
  readonly label: string
  readonly href: string | null
  readonly enabled: boolean
  /** Why it is disabled, in the page's own words. */
  readonly reason: string
  readonly press: () => void
}

type Paint = (canvas: HTMLCanvasElement) => () => void

export interface Art {
  readonly thumb: Paint
  readonly full: Paint
}

/** What the ledger needs to know about one row. */
export interface Entry {
  readonly key: number
  /** The page's own picture. Null when it has none. */
  readonly art: Art | null
  readonly name: string
  readonly kind: string
  /** From the outermost place inward. */
  readonly place: readonly string[]
  /** It is docked in something, such as a station. */
  readonly moored: boolean
  readonly check: Check | null
  /** What is wrong with it, in words. */
  readonly alarms: readonly string[]
  /** More text that a search should find, such as the names of the crew. */
  readonly words: string
}

/** The shape of a bar: plates for the hull, an arc for shields, cells for ionic power. */
export type Form = 'plates' | 'field' | 'cells' | 'plain'

export interface Gauge {
  readonly name: string
  readonly form: Form
  readonly load: Load
  /** What is wrong with it, in words. Empty when nothing is. */
  readonly alarm: string
}

export type Cell =
  | {
      readonly kind: 'words'
      readonly text: string
      readonly note?: string
      readonly tone?: 'quiet'
    }
  | ({ readonly kind: 'gauge' } & Gauge)
  | {
      readonly kind: 'condition'
      /** Everything that is wrong, the worst first. */
      readonly alarms: readonly string[]
      /** A value below its maximum that isn't a fault, such as “Shields 44 of 60”. */
      readonly state: string
      /** The word for one without any fault. */
      readonly fine: string
      readonly gauges: readonly Gauge[]
    }
  | {
      readonly kind: 'person'
      /** Empty when nobody has the post. */
      readonly name: string
      readonly vacant: string
    }
  | {
      readonly kind: 'step'
      readonly step: Step
      /** Shows only the icon. The label moves to the tooltip. */
      readonly sign?: boolean
    }

export type Mark = 'pilot' | 'commander'

/** What a column holds. The stylesheet gives each kind a width (`--room-…`). */
export type Room = 'condition' | 'gauge' | 'state' | 'spot' | 'person' | 'step' | 'key'

export interface Column<T> {
  readonly name: string
  readonly room: Room
  readonly mark?: Mark
  /** Aligns the values to the right. */
  readonly numeric?: boolean
  /** Only a wide window has room for it. */
  readonly extra?: boolean
  /** Most entries don't have it, so an empty cell shows nothing instead of “Not stated”. */
  readonly rare?: boolean
  /** Null when the page doesn't state it. */
  readonly read: (entry: T) => Cell | null
}

/**
 * Every view keeps the order condition, place, people, next step. It has five columns. A narrow
 * window shows only the three that aren't extra.
 */
export interface View<T> {
  readonly id: string
  readonly name: string
  readonly columns: readonly Column<T>[]
}

export type Slot = 'first' | 'second' | 'third' | 'extra'

/** Gives each column its place in the narrow layout, which has room for three values. */
export function slots<T>(columns: readonly Column<T>[]): readonly (Column<T> & { slot: Slot })[] {
  const free: Slot[] = ['first', 'second', 'third']
  return columns.map((column) => ({
    ...column,
    slot: column.extra ? 'extra' : (free.shift() ?? 'extra'),
  }))
}

/** The `grid-template-columns` of a row. */
export function tracks<T>(columns: readonly Column<T>[]): string {
  return columns.map(({ room }) => `var(--room-${room})`).join(' ')
}

/** A filter that the player switches on with one press. */
export interface Fact<T> {
  readonly id: string
  readonly name: string
  /** Completes “No ship is …”. */
  readonly phrase: string
  readonly icon: 'warning' | 'vacant'
  readonly test: (entry: T) => boolean
}

/** All entries at one place. */
export interface Quay<T> {
  readonly id: string
  readonly name: string
  /** The places around it, from near to far. */
  readonly within: string
  readonly entries: readonly T[]
  readonly total: number
}

export interface Noun {
  readonly one: string
  readonly many: string
}

export interface Option {
  readonly value: string
  readonly label: string
}

/** A field of the game's own group action. */
export interface Field {
  readonly key: string
  readonly label: string
  /** One line, several lines, a box, one of a few, or one of a list. */
  readonly kind: 'text' | 'long' | 'check' | 'pick' | 'list'
  /** The hint that the page shows beside the field. */
  readonly hint: string
  readonly enabled: boolean
  /** The `maxlength` of the original. */
  readonly limit: number | null
  readonly options: readonly Option[]
  readonly value: () => string
  readonly set: (value: string) => void
}

export interface GroupAction {
  /** The text of the list before an action is chosen. */
  readonly prompt: string
  readonly choices: readonly Option[]
  readonly chosen: () => string
  readonly choose: (value: string) => void
  readonly fields: readonly Field[]
  /** The page's own help text. */
  readonly help: string
  readonly note: Notice | null
  readonly run: Control | null
  /** Why only the original page can finish the action. Empty when Meridian can. */
  readonly elsewhere: string
}

/** What the page says about a selection beyond this page of the list. */
export interface Reach {
  readonly text: string
  readonly way: Control | null
}

/** “an” before a vowel, and before NPC, which a player says letter by letter. */
export const article = (word: string) => (/^(?:[aeiou]|NPC)/iu.test(word) ? 'an' : 'a')

export const titled = (word: string) => word.replace(/^./u, (first) => first.toUpperCase())

export function count(amount: number, noun: Noun): string {
  return `${amount} ${amount === 1 ? noun.one : noun.many}`
}

const placeId = (place: readonly string[]) => place.join('\n')

/** Keeps the entries that match every filter and every word of the search. */
export function narrow<T extends Entry>(
  entries: readonly T[],
  facts: readonly Fact<T>[],
  query: string,
): readonly T[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  return entries.filter((entry) => {
    if (!facts.every((fact) => fact.test(entry))) return false
    const text = [entry.name, entry.kind, ...entry.place, ...entry.alarms, entry.words]
      .join('\n')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}

/** Groups by place, in the order of the page. All entries set that order, so a filter moves nothing. */
export function quays<T extends Entry>(all: readonly T[], shown: readonly T[]): readonly Quay<T>[] {
  const visible = new Set(shown.map((entry) => entry.key))
  const places = new Map<string, T[]>()
  for (const entry of all) {
    const id = placeId(entry.place)
    places.set(id, [...(places.get(id) ?? []), entry])
  }
  return Array.from(places, ([id, entries]): Quay<T> => {
    const place = entries[0]?.place ?? []
    return {
      id,
      name: place.at(-1) ?? 'Place not stated',
      within: place.slice(0, -1).toReversed().join(', '),
      entries: entries.filter((entry) => visible.has(entry.key)),
      total: entries.length,
    }
  }).filter((quay) => quay.entries.length)
}

/** The whole list as one group, in the order of the page. */
export function row<T extends Entry>(all: readonly T[], shown: readonly T[]): readonly Quay<T>[] {
  return shown.length ? [{ id: '', name: '', within: '', entries: shown, total: all.length }] : []
}

/** Such as “in 4 places”. Empty when the page states no place. */
export function whereabouts<T extends Entry>(all: readonly T[]): string {
  const places = new Set(all.filter(({ place }) => place.length).map(({ place }) => placeId(place)))
  return places.size ? `in ${count(places.size, { one: 'place', many: 'places' })}` : ''
}

/** Why the list is empty, with every filter and search word that is on. */
export function nothing<T extends Entry>(
  facts: readonly Fact<T>[],
  query: string,
  noun: Noun,
): string {
  const words = query.trim()
  const state = listed(facts.map((fact) => fact.phrase))
  if (!words) return state ? `No ${noun.one} is ${state}.` : `No ${noun.many} here.`
  return state
    ? `No ${noun.one} that is ${state} matches “${words}”.`
    : `No ${noun.one} matches “${words}”.`
}
