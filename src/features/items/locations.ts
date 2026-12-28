import type { Item, Stop } from './model'

export interface LocationGroup {
  label: string
  keys: number[]
  warnings: number
  checked: number
}

export function needsAttention(item: Item) {
  return item.status.some((line) => line.warning)
}

/**
 * The place a player would look in first: whoever carries the item, else the craft or building it is
 * in, else the nearest world with a name.
 */
export function stopOf({ location }: Pick<Item, 'location'>): Stop | undefined {
  const named = location.filter(({ name }) => name.trim())
  for (const role of ['carrier', 'craft', 'world'] as const) {
    const stop = named.find((entry) => entry.role === role)
    if (stop) return stop
  }
  return named.at(-1)
}

export function placeOf(item: Pick<Item, 'location'>): string {
  return stopOf(item)?.name.trim() ?? ''
}

const same = (a: Stop, b: Stop) => a.role === b.role && a.name === b.name

/** Where a whole group is, beyond its own name. Its heading says so once for all of its items. */
export function sharedStops(items: readonly Pick<Item, 'location'>[]): Stop[] {
  const [first, ...others] = items
  const own = first && stopOf(first)
  return (first?.location ?? []).filter(
    (stop) =>
      stop.name.trim() &&
      stop !== own &&
      others.every(({ location }) => location.some((entry) => same(entry, stop))),
  )
}

/** What is left to say about one item once its heading has spoken. */
export function ownStops(item: Pick<Item, 'location'>, shared: readonly Stop[]): Stop[] {
  const own = stopOf(item)
  return item.location.filter(
    (stop) => stop.name.trim() && stop !== own && !shared.some((entry) => same(entry, stop)),
  )
}

/** Keep the game's order both among first occurrences and inside each group. */
export function locations(items: readonly Item[]): LocationGroup[] {
  const groups = new Map<string, LocationGroup>()
  for (const item of items) {
    const label = placeOf(item)
    let group = groups.get(label)
    if (!group) {
      group = { label, keys: [], warnings: 0, checked: 0 }
      groups.set(label, group)
    }
    group.keys.push(item.key)
    if (needsAttention(item)) group.warnings++
    if (item.selected) group.checked++
  }
  return [...groups.values()]
}
