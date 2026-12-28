import type { Stop } from '../../src/features/items/model'

/** One line of a location block. */
export function stop(role: Stop['role'], name: string, label = ''): Stop {
  return { role, label, name, note: '', href: '', fresh: false }
}

/** Lines without a label. The last one is the place itself. */
export function place(...names: string[]): Stop[] {
  return names.map((name) => stop('place', name))
}
