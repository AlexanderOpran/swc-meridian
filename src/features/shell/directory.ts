/** The game's own menu that holds a link. The adapter validates links against it. */
export type Group = 'Control' | 'Personal inventory' | 'Manage' | 'Community'

export interface Destination {
  group: Group
  label: string
  href: string
  current: boolean
}

// The order of every menu in Meridian: the rail, the activity menu, the compact bar and Navigate.
// The sections, and the pages in each of them, start with what is closest to the player.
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
  Combat: ['Weapons Targeting', 'Weapons Overview'],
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
const fallbacks: Record<Group, Section> = {
  Control: 'Travel',
  'Personal inventory': 'Personal inventory',
  Manage: 'Business',
  Community: 'Community',
}

/** The section of a link. One that Meridian doesn't know goes by the game's own menu. */
export function sectionOf({ group, label }: Destination): Section {
  return homes.get(label)?.section ?? fallbacks[group]
}

/** The position of a link in every menu. An unknown one comes last in its section. */
export function slot(link: Destination): number {
  return sections.indexOf(sectionOf(link)) * 100 + (homes.get(link.label)?.place ?? 99)
}

export function arrange(links: readonly Destination[]): Destination[] {
  return [...links].sort((a, b) => slot(a) - slot(b))
}

function pick(links: readonly Destination[], names: readonly string[]) {
  return arrange(links.filter((link) => names.includes(link.label)))
}

/** The name of the current activity. Every category of gear counts as Personal inventory. */
export function activityName(link: Destination): string {
  const section = sectionOf(link)
  return section === 'Personal inventory' ? section : link.label
}

/** The pages that belong with an activity, itself included even if Meridian doesn't know it. */
export function siblings(links: readonly Destination[], activity: Destination): Destination[] {
  const section = sectionOf(activity)
  return arrange(
    links.filter(
      (link) => sectionOf(link) === section && (homes.has(link.label) || link === activity),
    ),
  )
}

/** The game offers one of the two at a time, so they share one position. */
const walks = ['Room Travel', 'Ground Travel']

/** Four shortcuts for the compact bar. The current activity is always one of them. */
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
  // Only offered inside a craft. It comes last so that nothing else moves when it appears.
  [...walks, 'Cockpit'],
]

/**
 * The groups of the rail. Any other current page comes after them, so no station moves, and so does
 * the page that the player is on the way to.
 */
export function railLinks(links: readonly Destination[], going = ''): Destination[][] {
  const others = links.filter(
    (link) => (link.current || link.href === going) && !rail.flat().includes(link.label),
  )
  const sets = rail.map((names) => pick(links, names))
  // Another way to travel joins the last group. Anything else gets a group of its own.
  const [travel, rest] = [true, false].map((ways) =>
    others.filter((link) => (sectionOf(link) === 'Travel') === ways),
  )
  if (travel) sets.at(-1)?.push(...travel)
  if (rest) sets.push(rest)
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
  // Skip only vowels across words, so "rmt" finds Room Travel and not Raw Materials.
  const consonants = words.length > 1 ? compact.replace(/[aeiou]/g, '') : ''
  // The game's own name of a menu finds everything in it.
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

/** The best rank for a search. Up to 2 per search word means a match at the start of a word. */
export function best(links: readonly Destination[], query: string): number {
  const terms = query.toLowerCase().match(/\S+/g) ?? []
  return Math.min(...links.map((link) => relevance(link, terms)))
}

export function directory(links: readonly Destination[], query: string) {
  const terms = query.toLowerCase().match(/\S+/g) ?? []
  // Unknown links would only make the full list longer. A search still finds them.
  const arranged = arrange(terms.length ? links : links.filter(({ label }) => homes.has(label)))
  // The sorts are stable, so ties and an empty search keep the shared order.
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
