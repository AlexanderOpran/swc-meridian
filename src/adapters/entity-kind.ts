type EntityKind = 'character' | 'npc' | 'creature' | 'droid'

/** Every game id starts with a type number, such as “10:123”. All pages use the same numbers. */
const kinds: ReadonlyMap<string, EntityKind> = new Map([
  ['1', 'character'],
  ['10', 'npc'],
  ['11', 'creature'],
  ['13', 'droid'],
])

/** Takes a whole id or only its type number. */
export function entityKind(id: string): EntityKind | 'unknown' {
  return kinds.get(id.split(':')[0] ?? '') ?? 'unknown'
}
