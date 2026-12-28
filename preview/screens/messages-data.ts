// All people, places, texts and times are fictional.

/** Year 28 Day 32, 12:46 in minutes. The clock of the fixtures shows the same time. */
const present = ((28 * 365 + 31) * 24 + 12) * 60 + 46

function partsOf(ago: number) {
  const minutes = present - Math.round(ago * 60)
  const days = Math.floor(minutes / 1440)
  return {
    year: Math.floor(days / 365),
    day: (days % 365) + 1,
    time: `${Math.floor((minutes % 1440) / 60)}:${String(minutes % 60).padStart(2, '0')}`,
  }
}

/** Like the game, without a leading zero in the hour. */
export function timeOf(ago: number) {
  const { year, day, time } = partsOf(ago)
  return `Year ${year} Day ${day}, ${time}`
}
export function shortTimeOf(ago: number) {
  const { year, day, time } = partsOf(ago)
  return `Y${year}D${day} ${time}`
}
/** Addresses of the game count seconds since Year 0. */
export const secondsOf = (ago: number) => (present - Math.round(ago * 60)) * 60 + 49

export interface Letter {
  id: number
  /** Hours before the present time of the fixture. */
  ago: number
  who: string
  /** Without a public profile, the name opens a new message. */
  profile: boolean
  /** A character of the game. The page has no Reply for it. */
  guide?: true
  /** One of the decorated letters in LetterBody.vue. */
  body?: 'poster' | 'banner' | 'lesson'
  text: string
}

const long =
  'I went through the manifests twice. The first two holds are exactly as you left them, sealed and dry. The third is a different story: someone moved the coils to reach the locker behind them, and nobody put them back.\n\nNothing is missing. I counted, and then I asked Bram to count, because I did not believe myself either.\n\nHere is what I would do. Move the coils to the upper rack, where the lifter can reach them. Leave the locker free. Put a tag on it that says who has the key, because that is the question everybody asks me.\n\nIf you want it done before you leave, say so by tomorrow evening. After that I am at Farwater for three days, and the lifter goes with me.\n\nThe number of the locker is 14. The spare key is where you would look last.'

const inbox: readonly Omit<Letter, 'id'>[] = [
  { ago: 1.4, who: 'Ada Renn', profile: true, text: 'It fits. Thank you!' },
  { ago: 3.1, who: 'Corvin Ashdale', profile: false, body: 'poster', text: '' },
  { ago: 9.2, who: 'Tomas Vey', profile: true, text: long + '\n\nTomas' },
  {
    ago: 16.7,
    who: 'Ilse Marrow',
    profile: true,
    text: 'I will be at Ember Quay until tomorrow evening. If you want the survey charts, that is the place and the time.',
  },
  { ago: 20.2, who: 'Pell Outfitters', profile: false, body: 'banner', text: '' },
  {
    ago: 22.5,
    who: 'Joss Harrow',
    profile: false,
    text: '\n\nThanks for the lift. I owe you one, and I keep a list.\n\n\nJoss\n',
  },
  { ago: 26, who: 'Harbormaster Lune', profile: false, guide: true, body: 'lesson', text: '' },
  {
    ago: 41,
    who: 'Ada Renn',
    profile: true,
    text: 'Your scanner is ready. Low charge again, so I left it on the stand overnight.',
  },
]

const names = ['Mirel Okono', 'Bram Tallow', 'Ilse Marrow', 'Tomas Vey', 'Joss Harrow', 'Ada Renn']
const notes = [
  'The council moved the meeting to Day 36. Same room at Aster Vale, one hour earlier.',
  'Two crates went to the wrong pier. Sorted now, nothing for you to do.',
  'Can you bring four power cells on your way back? I pay what they cost you.',
  'Looking for the owner of the field case with the blue tape. Is it yours?',
  'Made it. The air here smells of paint.',
]
const wide = 'Wilhelmina Castellane-Overbeek of the Western Basin Survey'

const more = Array.from({ length: 60 }, (_, index): Omit<Letter, 'id'> => ({
  ago: 44 + index * 7.3,
  who: index === 2 ? wide : (names[index % names.length] ?? ''),
  profile: index % 3 > 0,
  text: notes[index % notes.length] ?? '',
}))

export function lettersFor(scenario: string | null): Letter[] {
  const all = scenario === 'empty' ? [] : scenario === 'dense' ? [...inbox, ...more] : inbox
  return all.map((letter, index) => Object.assign({ id: 7100 - index }, letter))
}

/** “[Farwater]” becomes a link of the page. */
export type EventRow = readonly [ago: number, kind: string, text: string, place?: string]

const gained = (amount: number, text: string) =>
  `You gained ${amount} XP with the following message: ${text}`

const personal: readonly EventRow[] = [
  [0.4, 'XP', gained(5, 'Finished a round trip above [Aster Vale] at (3, 11)')],
  [1.2, 'XP', gained(15, 'Finished your first landing in fog')],
  [2.6, 'Credit', 'You paid 1,250 credits to [Kestrel Yard] for the pier.'],
  [5.1, 'General', 'You have begun walking at (4, 13) and are heading to (11, 5).'],
  [6.4, 'XP', gained(45, 'Finished walking at (4, 13)')],
  [9.8, 'XP', gained(125, 'You completed the quest *The Low Lantern*')],
  [15.2, 'NPC', "[Oren Pike]'s contract runs for 12 more days."],
  [15.3, 'XP', gained(15, 'You docked at a station for the first time.')],
  [17.9, 'Travel', 'Your course has changed because the pier is closed.'],
  [17.9, 'XP', gained(0, 'Turned back before the ridge at (7, 1)')],
  [
    20.4,
    'General',
    '*Port Authority* has moved your berth to *Pier 9*. The new berth is yours from the next day on, in every list that names it, and older papers keep the pier that was yours when you signed them.',
  ],
  [30.1, 'XP', gained(25, 'Finished crossing the ridge at (7, 1)')],
  [52.7, 'Inventory Request', 'Your request for a cargo lifter at [Farwater] was granted.'],
]

const busy = Array.from({ length: 50 }, (_, index): EventRow => [
  0.3 + index * 2.9,
  'XP',
  gained((index % 7) * 6 + 2, `Finished surveying the ground at (${index % 9}, ${index % 5}).`),
])

const fights: readonly EventRow[] = [
  [
    1.1,
    'Combat',
    'You attacked the squad led by Sable Crane: [Battle Report]',
    'Bellshore, Low pier',
  ],
  [
    1.3,
    'Combat',
    "You were attacked by Sable Crane's Dune Finch: [Battle Report]",
    'Bellshore, Low pier',
  ],
  [
    27.5,
    'Combat',
    "You attacked Warden 7's Quarry Hound: [Battle Report]",
    'Ember Quay, Survey field',
  ],
  [96, 'Combat', 'You were attacked by the squad led by Bram Holt: [Battle Report]', 'Farwater'],
]

export function eventsFor(scenario: string | null, mode = 'perso'): readonly EventRow[] {
  if (mode === 'combat') return scenario === 'empty' ? [] : fights
  return scenario === 'empty' ? [] : scenario === 'dense' ? busy : personal
}

/** Hours since the player last opened this list. */
export function lastVisit(scenario: string | null): number {
  return scenario === 'dense' ? 400 : scenario === 'read' ? 0.1 : 3
}

export const tabs = [
  { mode: 'perso', name: 'Personal Events', count: 0 },
  { mode: 'journal', name: 'Journal Events', count: 0 },
  { mode: 'factions', name: 'Faction Events', count: 12 },
  { mode: 'inventory', name: 'Inventory Events', count: 0 },
  { mode: 'combat', name: 'Combat Events', count: 0 },
  { mode: 'factioncombat', name: 'Faction Combat Events', count: 0 },
  { mode: 'room', name: 'Room Events', count: 3 },
  { mode: 'account', name: 'Account Events', count: 0 },
]

export const periods = [
  { id: 1, name: 'Last Day', hours: 24 },
  { id: 2, name: 'Last Week', hours: 168 },
  { id: 3, name: 'Last Month', hours: 730 },
  { id: 4, name: 'All Time', hours: Infinity },
]
/** The number stands for the category in addresses and picture names. */
export const kinds = [
  { id: 6, name: 'Cockpit' },
  { id: 15, name: 'Combat' },
  { id: 5, name: 'Credit' },
  { id: 1, name: 'General' },
  { id: 12, name: 'Inventory Request' },
  { id: 9, name: 'NPC' },
  { id: 27, name: 'Travel' },
  { id: 3, name: 'XP' },
]

/** A neutral stand-in for a picture of the game. */
export function picture(size: number, seed: number): string {
  const marks = ['M30 66 50 30l20 36z', 'M32 32h36v36H32z', 'M50 28 72 50 50 72 28 50z']
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><path fill="#1b2a36" d="M0 0h100v100H0z"/><path fill="none" stroke="#7d93a3" stroke-width="7" d="${marks[seed % marks.length]}"/></svg>`,
  )}`
}
