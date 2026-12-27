export interface Ship {
  readonly key: string
  readonly name: string
  readonly model: string
  readonly system: string
  readonly position: string
  readonly cargo: string
  readonly hull: string
  readonly status: string
  readonly warning: boolean
  readonly artwork: boolean
  readonly selected: boolean
}

export interface Filters {
  readonly query: string
  readonly status: string
  readonly compare: boolean
}

export const allShips: Filters = { query: '', status: '', compare: false }

export function filterShips(ships: readonly Ship[], filters: Filters): readonly Ship[] {
  const needle = filters.query.trim().toLowerCase()
  return ships.filter(
    (ship) =>
      (!filters.compare || ship.selected) &&
      (!filters.status || ship.status === filters.status) &&
      (!needle ||
        [ship.name, ship.model, ship.system].some((text) => text.toLowerCase().includes(needle))),
  )
}

export interface ShipView {
  ships: readonly Ship[]
  visible: readonly Ship[]
  statuses: readonly string[]
  selected: number
  concealedSelections: number
  filters: Filters
  active: Ship | null
  compact: boolean
}

export function project(
  ships: readonly Ship[],
  filters: Filters,
  key: string | null,
  compact: boolean,
): ShipView {
  const statuses = [...new Set(ships.map((item) => item.status))].filter(Boolean).sort()
  const selected = ships.filter((item) => item.selected).length
  const effective = {
    query: filters.query,
    status: statuses.includes(filters.status) ? filters.status : '',
    compare: selected > 0 && filters.compare,
  }
  const visible = filterShips(ships, effective)
  const active =
    visible.find((item) => item.key === key) ??
    (key !== null && !compact ? visible[0] : null) ??
    null
  return {
    ships,
    visible,
    statuses,
    selected,
    concealedSelections: selected - visible.filter((item) => item.selected).length,
    filters: effective,
    active,
    compact,
  }
}
