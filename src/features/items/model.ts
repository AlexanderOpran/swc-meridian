import { needsAttention } from './locations'

export interface ItemStatus {
  readonly text: string
  readonly warning: boolean
}

export interface Item {
  /** Local to one mount. No game identifier leaves the adapter. */
  readonly key: number
  readonly name: string
  readonly type: string
  readonly status: readonly ItemStatus[]
  readonly location: readonly string[]
  readonly artwork: boolean
  readonly selected: boolean
}

export type Inspection = { kind: 'item'; key: number; warnings?: boolean } | { kind: 'comparison' }

export interface ItemView {
  items: Item[]
  matches: Item[]
  selected: Item[]
  hiddenChecks: number
  query: string
  active: Item | null
  reviewingWarnings: boolean
  comparing: boolean
}

/** Search only text already visible on this page. Never infer a route from a location. */
export function matchingItems(items: readonly Item[], query: string): Item[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  if (!terms.length) return [...items]
  return items.filter((item) => {
    const text = [item.name, item.type, ...item.location, ...item.status.map((line) => line.text)]
      .join('\n')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}

export function projectItems(
  items: Item[],
  query: string,
  inspection: Inspection | null,
  hiddenChecks = 0,
): ItemView {
  const matches = query.trim() ? matchingItems(items, query) : items
  const selected = items.filter((item) => item.selected)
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
    active,
    reviewingWarnings: !!active && inspection?.kind === 'item' && !!inspection.warnings,
    comparing: inspection?.kind === 'comparison' && selected.length > 1,
  }
}
