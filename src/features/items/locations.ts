import type { Item } from './model'

export interface LocationGroup {
  label: string
  keys: number[]
  warnings: number
}

export function needsAttention(item: Item) {
  return item.status.some((line) => line.warning)
}

/** The outermost line is the visible place label. It conveys no ownership or route.
 * Keep the game's order both among first occurrences and inside each group. */
export function locations(items: readonly Item[]): LocationGroup[] {
  const groups = new Map<string, LocationGroup>()
  for (const item of items) {
    const label = item.location.at(-1)?.trim() ?? ''
    let group = groups.get(label)
    if (!group) {
      group = { label, keys: [], warnings: 0 }
      groups.set(label, group)
    }
    group.keys.push(item.key)
    if (needsAttention(item)) group.warnings++
  }
  return [...groups.values()]
}
