import type { Control, Notice } from '../../../adapters/controls'
import type { Load } from '../../screens/load'
import { listed } from '../../screens/words'

/** Read live. A check changes a property of the original box, and no observer reports that. */
export interface Check {
  readonly on: () => boolean
  readonly enabled: boolean
  readonly press: () => void
}

/** A link or a control that the original page offers for one entry. */
export interface Step {
  readonly id: string
  readonly label: string
  readonly href: string | null
  readonly enabled: boolean
  /** Why it is closed, in the page's own words. */
  readonly reason: string
  readonly press: () => void
}

type Paint = (canvas: HTMLCanvasElement) => () => void

export interface Art {
  readonly thumb: Paint
  readonly full: Paint
}

/** What a holding of any type tells the ledger. */
export interface Entry {
  readonly key: number
  /** The picture that the page shows for it. Meridian never draws one of its own. */
  readonly art: Art | null
  readonly name: string
  readonly kind: string
  /** From the outermost place inward. */
  readonly place: readonly string[]
  /** It lies inside something, such as a station. */
  readonly moored: boolean
  readonly check: Check | null
  /** What is wrong with it, in words. Every view shows that something is. */
  readonly alarms: readonly string[]
  /** More words of the page that a search should find, such as the people. */
  readonly words: string
}

/** Plates that break away, a field that spans the hull, cells that hold a charge, or a plain bar. */
export type Form = 'plates' | 'field' | 'cells' | 'plain'

export interface Gauge {
  readonly name: string
  readonly form: Form
  readonly load: Load
  /** What is wrong with it, in words. Empty while it is sound. */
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
      /** Everything that is wrong, the worst first. Empty while all is sound. */
      readonly alarms: readonly string[]
      /** What is not at its maximum, in the figures of the page. */
      readonly state: string
      readonly gauges: readonly Gauge[]
    }
  | {
      readonly kind: 'person'
      /** Empty when the page says that nobody has the post. */
      readonly name: string
      readonly vacant: string
    }
  | {
      readonly kind: 'step'
      readonly step: Step
      /** Only its sign. The words come with a tooltip. */
      readonly sign?: boolean
    }

export type Mark = 'pilot' | 'commander'

/** What a column holds decides how much of the row it needs. */
export type Room = 'condition' | 'gauge' | 'state' | 'spot' | 'person' | 'step' | 'key'

export interface Column<T> {
  readonly name: string
  readonly room: Room
  readonly mark?: Mark
  /** Numbers that a player compares end at one edge. */
  readonly numeric?: boolean
  /** Only a wide window has room for it. */
  readonly extra?: boolean
  /** The game marks only some with it, so a cell without it stays empty. */
  readonly rare?: boolean
  /** Null when the page doesn't state it. */
  readonly read: (entry: T) => Cell | null
}

/**
 * Every view keeps one order: is it all right, where is it, who has it, what can I do. It has five
 * columns, and two of them are extra. The other three are the answer that the view is named for.
 */
export interface View<T> {
  readonly id: string
  readonly name: string
  readonly columns: readonly Column<T>[]
}

export type Slot = 'first' | 'second' | 'third' | 'extra'

/** Where each column stands on a narrow row, which has room for three values. */
export function slots<T>(columns: readonly Column<T>[]): readonly (Column<T> & { slot: Slot })[] {
  const free: Slot[] = ['first', 'second', 'third']
  return columns.map((column) => ({
    ...column,
    slot: column.extra ? 'extra' : (free.shift() ?? 'extra'),
  }))
}

/** The tracks of a row. Each one is as wide as the longest thing that its column can say. */
export function tracks<T>(columns: readonly Column<T>[]): string {
  return columns.map(({ room }) => `var(--room-${room})`).join(' ')
}

/** One thing a player wants to pick out in a single press. */
export interface Fact<T> {
  readonly id: string
  readonly name: string
  /** Completes “No ship is …”. */
  readonly phrase: string
  readonly icon: 'warning' | 'vacant'
  readonly test: (entry: T) => boolean
}

/** Everything that lies at one place. */
export interface Quay<T> {
  readonly id: string
  readonly name: string
  /** What the place lies in, from near to far. */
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
  /** What the game says beside it. */
  readonly hint: string
  readonly enabled: boolean
  /** How many characters the original takes. */
  readonly limit: number | null
  readonly options: readonly Option[]
  readonly value: () => string
  readonly set: (value: string) => void
}

export interface GroupAction {
  /** What the list of actions says before one is chosen. */
  readonly prompt: string
  readonly choices: readonly Option[]
  readonly chosen: () => string
  readonly choose: (value: string) => void
  readonly fields: readonly Field[]
  /** The game's own explanation of what it asks for. */
  readonly help: string
  readonly note: Notice | null
  readonly run: Control | null
  /** Why the action has to be finished on the original page. Empty when it can be finished here. */
  readonly elsewhere: string
}

/** What the game says about a selection that reaches further than this page. */
export interface Reach {
  readonly text: string
  readonly way: Control | null
}

export function count(amount: number, noun: Noun): string {
  return `${amount} ${amount === 1 ? noun.one : noun.many}`
}

const placeId = (place: readonly string[]) => place.join('\n')

/** Words the player can see on this page, plus every fact that is switched on. */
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

/**
 * Places stand in the page's own order, and so do the ships at each. The order depends on all
 * entries, so a filter never moves a place.
 */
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

/** The whole list as one, in the order that the game gave it. */
export function row<T extends Entry>(all: readonly T[], shown: readonly T[]): readonly Quay<T>[] {
  return shown.length ? [{ id: '', name: '', within: '', entries: shown, total: all.length }] : []
}

/** Where everything is. The name of the list and its size stand above this line. */
export function whereabouts<T extends Entry>(all: readonly T[]): string {
  const places = new Set(all.filter(({ place }) => place.length).map(({ place }) => placeId(place)))
  return places.size ? `in ${count(places.size, { one: 'place', many: 'places' })}` : ''
}

/** Why the list is empty, naming every switch and word that narrows it. */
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
