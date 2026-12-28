import type { Stop } from '../../src/features/items/model'

/** One line of a location block, for items that only exist in a test. */
export function stop(role: Stop['role'], name: string, label = ''): Stop {
  return { role, label, name, note: '', href: '', fresh: false }
}

/** Plain lines without a label, the last of which is the place itself. */
export function place(...names: string[]): Stop[] {
  return names.map((name) => stop('place', name))
}
