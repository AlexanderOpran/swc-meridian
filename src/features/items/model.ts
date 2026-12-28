import { needsAttention, placeOf } from './locations'

/** One line of the game's location cell, such as the carrier or the room. */
export interface Stop {
  readonly role: 'carrier' | 'craft' | 'room' | 'world' | 'place'
  /** The game's own label. Empty when it wrote none. */
  readonly label: string
  /** Empty when the line holds only coordinates. */
  readonly name: string
  /** Ship type or coordinates. */
  readonly note: string
  /** Target of the game's own link. Empty when there is none. */
  readonly href: string
  /** The game opens this link in a new tab. */
  readonly fresh: boolean
}

/** Another labelled line of an item, such as its quartermaster. */
export interface Note {
  readonly label: string
  readonly value: string
}

export interface ItemStatus {
  readonly text: string
  readonly warning: boolean
}

export interface Item {
  /** Made by Meridian for one page view. The game’s own ids stay in the adapter. */
  readonly key: number
  readonly name: string
  readonly type: string
  /** Only notes with a value. The game writes “None” for the others. */
  readonly notes: readonly Note[]
  readonly status: readonly ItemStatus[]
  /** From the nearest place outward. */
  readonly location: readonly Stop[]
  readonly artwork: boolean
  readonly selected: boolean
}

export type Inspection = { kind: 'item'; key: number; warnings?: boolean } | { kind: 'comparison' }

export interface ItemView {
  items: Item[]
  /** Items that match the search or the chosen place. All items when neither is set. */
  matches: Item[]
  /** In the order in which they were checked. */
  selected: Item[]
  hiddenChecks: number
  query: string
  /** The place chosen in the list, or null. */
  spot: string | null
  /** Name of the game's own active filter, or empty. */
  filter: string
  active: Item | null
  reviewingWarnings: boolean
  comparing: boolean
}

/** Items whose visible text contains all words of the query. */
export function matchingItems(items: readonly Item[], query: string): Item[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  if (!terms.length) return [...items]
  return items.filter((item) => {
    const status = item.status.map((line) => line.text)
    const places = item.location.flatMap(({ name, note }) => [name, note])
    const notes = item.notes.map(({ value }) => value)
    const text = [item.name, item.type, ...notes, ...places, ...status].join('\n').toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}

/**
 * The line of an item that explains why a search found it. Empty when its name, its type or one of
 * the shown places does.
 */
export function hiddenMatch(item: Item, places: readonly string[], query: string): string {
  const shown = [item.name, item.type, ...places].join('\n').toLowerCase()
  const term = searchTerms(query).find((word) => !shown.includes(word))
  if (!term) return ''
  const lines = [
    ...item.notes.map(({ label, value }) => `${label} ${value}`),
    ...item.location.map(({ name, note }) => [name, note].filter(Boolean).join(' ')),
  ]
  return lines.find((line) => line.toLowerCase().includes(term)) ?? ''
}

export interface Situation {
  query: string
  inspection: Inspection | null
  hiddenChecks?: number
  /** Keys of the checked items, in the order in which they were checked. */
  picked?: readonly number[]
  spot?: string | null
  filter?: string
}

export function projectItems(items: Item[], situation: Situation): ItemView {
  const { query, inspection, hiddenChecks = 0, picked = [], filter = '' } = situation
  const searching = query.trim().length > 0
  const spot = searching ? null : (situation.spot ?? null)
  const matches = searching
    ? matchingItems(items, query)
    : spot === null
      ? items
      : items.filter((item) => placeOf(item) === spot)
  const turn = ({ key }: Item) => (picked.includes(key) ? picked.indexOf(key) : picked.length)
  const selected = items.filter((item) => item.selected).sort((a, b) => turn(a) - turn(b))
  const active =
    inspection?.kind === 'item'
      ? (items.find(
          (entry) =>
            entry.key === inspection.key && (!inspection.warnings || needsAttention(entry)),
        ) ?? null)
      : null
  return {
    items,
    matches,
    selected,
    hiddenChecks,
    query,
    spot,
    filter,
    active,
    reviewingWarnings: !!active && inspection?.kind === 'item' && !!inspection.warnings,
    comparing: inspection?.kind === 'comparison' && selected.length > 1,
  }
}

/** The words of a query to highlight, longest first, so “beacon” is marked before “con”. */
export function searchTerms(query: string): string[] {
  return [...new Set(query.toLowerCase().match(/\S+/gu) ?? [])].sort((a, b) => b.length - a.length)
}
