/** Where the game keeps a link. The adapter checks a link against this menu. */
export type Group = 'Control' | 'Personal inventory' | 'Manage' | 'Community'

export interface Destination {
  group: Group
  label: string
  href: string
  current: boolean
}

// From near to far: who I am, what I own, where I can go, what I trade and whom I talk to. The rail,
// the activity menu, the compact bar and Navigate all follow it, so a hand that has learned one of
// them knows the rest. Inside a set the same rule holds: on me, with me, then further away.
const plan = {
  You: ['Character', 'Equipment', 'Party', 'NPC Control', 'Journal'],
  'Personal inventory': [
    'Items',
    'Ships',
    'Vehicles',
    'Droids',
    'NPCs',
    'Creatures',
    'Stations',
    'Facilities',
    'Cities',
    'Planets',
    'Raw Materials',
  ],
  Travel: ['Room Travel', 'Ground Travel', 'Scanner', 'Cockpit', 'Travel Planner'],
  Business: ['Credits', 'Market', 'Vendors', 'Production', 'Faction'],
  Community: [
    'Messages',
    'Events',
    'Inventory Events',
    'Combat Events',
    'Sim News',
    'GNS',
    'Members',
    'Chat',
    'Community',
    'Rules',
    'Settings',
  ],
} as const

export type Section = keyof typeof plan

const sections = Object.keys(plan) as Section[]
const homes = new Map<string, { section: Section; place: number }>(
  sections.flatMap((section) =>
    plan[section].map((label, place) => [label, { section, place }] as const),
  ),
)
const sets: Record<Group, Section> = {
  Control: 'Travel',
  'Personal inventory': 'Personal inventory',
  Manage: 'Business',
  Community: 'Community',
}

/** The set that a player would look in. A link that is new to Meridian stays with its own menu. */
export function sectionOf({ group, label }: Destination): Section {
  return homes.get(label)?.section ?? sets[group]
}

/** The place of a link in every menu. A link that is new to Meridian comes last in its set. */
export function slot(link: Destination): number {
  return sections.indexOf(sectionOf(link)) * 100 + (homes.get(link.label)?.place ?? 99)
}

export function arrange(links: readonly Destination[]): Destination[] {
  return [...links].sort((a, b) => slot(a) - slot(b))
}

function pick(links: readonly Destination[], names: readonly string[]) {
  return arrange(links.filter((link) => names.includes(link.label)))
}

/** What the player is doing, in the words the menus use for it. */
export function activityName(link: Destination): string {
  const section = sectionOf(link)
  return section === 'Personal inventory' ? section : link.label
}

/** Inside or outside. The game's menu has one of the two at a time, so they share one place. */
const walks = ['Room Travel', 'Ground Travel']

/** Four shortcuts for the compact bar. The current activity always has a place among them. */
export function quickLinks(links: readonly Destination[]): Destination[] {
  const current = links.find((link) => link.current)
  const owned = current && sectionOf(current) === 'Personal inventory'
  const names = owned
    ? ['Items', 'Ships', 'Vehicles', 'Droids']
    : ['Equipment', 'Items', ...walks, 'Party']
  if (current && !names.includes(current.label)) names.splice(-1, 1, current.label)
  return pick(links, names)
}

const rail = [
  ['Character', 'Equipment', 'Party'],
  ['Items', 'Ships', 'Vehicles', 'Droids'],
  // The game offers the cockpit only from inside a craft. It stands last, so nothing else moves.
  [...walks, 'Cockpit'],
]

/** The rail in its three sets. Any other current page follows them, so no station ever moves. */
export function railLinks(links: readonly Destination[]): Destination[][] {
  const current = links.find((link) => link.current && !rail.flat().includes(link.label))
  const sets = rail.map((names) => pick(links, names))
  // One more way to travel belongs to the last set. Anything else starts a set of its own.
  if (current && sectionOf(current) === 'Travel') sets.at(-1)?.push(current)
  else if (current) sets.push([current])
  return sets.filter((set) => set.length)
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
  // The game's own name for a menu still finds what is in it.
  const menu = link.group === 'Control' ? 'control position' : link.group.toLowerCase()
  const native = link.label === 'Cockpit' ? menu + ' ship controls' : menu
  const context = sectionOf(link).toLowerCase() + ' ' + native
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

/** The closest destination. Two per word or less is a match at the start of a word. */
export function best(links: readonly Destination[], query: string): number {
  const terms = query.toLowerCase().match(/\S+/g) ?? []
  return Math.min(...links.map((link) => relevance(link, terms)))
}

export function directory(links: readonly Destination[], query: string) {
  const terms = query.toLowerCase().match(/\S+/g) ?? []
  // A link that Meridian has no place for waits until somebody looks for it.
  const arranged = arrange(terms.length ? links : links.filter(({ label }) => homes.has(label)))
  // Stable sorts keep that order for ties and empty searches.
  return sections
    .flatMap((group) => {
      const ranked = arranged
        .filter((link) => sectionOf(link) === group)
        .map((link) => ({ link, rank: relevance(link, terms) }))
        .filter(({ rank }) => Number.isFinite(rank))
        .sort((a, b) => a.rank - b.rank)
      const first = ranked[0]
      return first ? [{ group, rank: first.rank, matches: ranked.map(({ link }) => link) }] : []
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ group, matches }) => ({ group, matches }))
}
