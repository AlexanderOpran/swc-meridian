import { needsAttention, placeOf } from './locations'

/** One line of the game's location block, such as who carries a thing or which room it is in. */
export interface Stop {
  readonly role: 'carrier' | 'craft' | 'room' | 'world' | 'place'
  /** The game's own word in front of it. Empty where it wrote none. */
  readonly label: string
  /** Empty where the line only holds coordinates. */
  readonly name: string
  /** The type of a craft, or coordinates. */
  readonly note: string
  /** The page that the game's own link leads to. */
  readonly href: string
  /** The game opens this page in a tab of its own. */
  readonly fresh: boolean
}

/** Something else the game writes about an item, such as its quartermaster. */
export interface Note {
  readonly label: string
  readonly value: string
}

export interface ItemStatus {
  readonly text: string
  readonly warning: boolean
}

export interface Item {
  /** Local to one mount. No game identifier leaves the adapter. */
  readonly key: number
  readonly name: string
  readonly type: string
  /** Only what is set. The game writes “None” for the rest. */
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
  /** What a search or a chosen place picks out. Everything, while neither is in use. */
  matches: Item[]
  /** In the order the player checked them. */
  selected: Item[]
  hiddenChecks: number
  query: string
  /** A place picked out in the plain list, where its gear is spread over the page. */
  spot: string | null
  /** The game's own filter, if one narrows this page. */
  filter: string
  active: Item | null
  reviewingWarnings: boolean
  comparing: boolean
}

/** Search only text already visible on this page. Never infer a route from a location. */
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

export interface Situation {
  query: string
  inspection: Inspection | null
  hiddenChecks?: number
  /** The order in which the player checked these keys. */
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

/** The words to mark inside the page, longest first, so a short one never splits a long one. */
export function searchTerms(query: string): string[] {
  return [...new Set(query.toLowerCase().match(/\S+/gu) ?? [])].sort((a, b) => b.length - a.length)
}
