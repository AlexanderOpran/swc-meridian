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

export type Inspection = { kind: 'item'; key: number } | { kind: 'comparison' }

export interface ItemView {
  items: Item[]
  matches: Item[]
  selected: Item[]
  hiddenChecks: number
  query: string
  active: Item | null
  comparing: boolean
}

export function projectItems(
  items: Item[],
  query: string,
  inspection: Inspection | null,
  hiddenChecks = 0,
): ItemView {
  const needle = query.trim().toLowerCase()
  const matches = needle
    ? items.filter((item) =>
        [item.name, item.type, ...item.location, ...item.status.map((line) => line.text)].some(
          (label) => label.toLowerCase().includes(needle),
        ),
      )
    : items
  const selected = items.filter((item) => item.selected)
  const active =
    inspection?.kind === 'item'
      ? (items.find((entry) => entry.key === inspection.key) ?? null)
      : null
  return {
    items,
    matches,
    selected,
    hiddenChecks,
    query,
    active,
    comparing: inspection?.kind === 'comparison' && selected.length > 1,
  }
}
