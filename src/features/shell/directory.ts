export const groups = ['Control', 'Personal inventory', 'Manage', 'Community'] as const

export type Group = (typeof groups)[number]

export interface Destination {
  group: Group
  label: string
  href: string
  current: boolean
}

export function quickLinks(links: Destination[]): Destination[] {
  const current = links.find((link) => link.current)
  const defaults =
    current?.group === 'Personal inventory'
      ? ['Ships', 'Vehicles', 'Items', 'Droids']
      : ['Room Travel', 'Equipment', 'Party', 'Items']
  // Keep the current activity in view even if it is normally in the directory.
  if (current && !defaults.includes(current.label)) defaults.splice(2, 1, current.label)
  return defaults.flatMap((label) => links.filter((link) => link.label === label))
}

function abbreviates(term: string, word: string) {
  if (term[0] !== word[0]) return false
  let next = 0
  for (const letter of word) {
    if (letter === term[next]) next++
    if (next === term.length) return true
  }
  return false
}

function relevance(link: Destination, terms: string[]) {
  const label = link.label.toLowerCase()
  if (!terms.length || terms.join(' ') === label) return 0
  const words = label.split(' ')
  const initials = words.map((word) => word[0]).join('')
  const compact = words.join('')
  // Across words, skip vowels only so "rmt" picks Room Travel over Raw Materials.
  const consonants = words.length > 1 ? compact.replace(/[aeiou]/g, '') : ''
  const context = link.group === 'Control' ? 'control position' : link.group.toLowerCase()
  let rank = 0
  for (const term of terms) {
    if (compact.startsWith(term)) rank += 1
    else if (term === initials || words.some((word) => word.startsWith(term))) rank += 2
    else if (label.includes(term)) rank += 3
    else if (consonants.startsWith(term) || words.some((word) => abbreviates(term, word))) rank += 4
    else if (context.includes(term)) rank += 5
    else return Infinity
  }
  return rank
}

export function directory(links: Destination[], query: string) {
  const terms = query.toLowerCase().match(/\S+/g) ?? []
  // Stable sorts keep the original group and link order for ties and empty searches.
  return groups
    .flatMap((group) => {
      const ranked = links
        .filter((link) => link.group === group)
        .map((link) => ({ link, rank: relevance(link, terms) }))
        .filter(({ rank }) => Number.isFinite(rank))
        .sort((a, b) => a.rank - b.rank)
      const first = ranked[0]
      return first ? [{ group, rank: first.rank, matches: ranked.map(({ link }) => link) }] : []
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ group, matches }) => ({ group, matches }))
}
