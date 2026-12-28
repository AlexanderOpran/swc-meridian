import { paintPlaceholder } from '../placeholder'

export interface Bar {
  prefix: 'HP' | 'Hull' | 'Shield'
  now: number
  max: number
}

export interface Person {
  /** The number before the colon is the type: 10 is an NPC, 11 a creature, 13 a droid. */
  uid: string
  name: string
  race: string
  job: string
  level: number
  slots: number
  owner: string
  bars: Bar[]
  /** The tooltip of the small shirt icon. Empty if the page shows no icon. */
  gear: string
  party: boolean
  /** Is in somebody else's party. */
  taken: boolean
  /** Belongs to the player, so the page shows a checkbox and buttons. */
  yours: boolean
  side: 'Friend' | 'Neutral'
  picture: string
}

export const you = 'Aster Vale'
export const limit = 12
export const sections = { 10: 'NPCs', 11: 'Creatures', 13: 'Droids' } as const
type Type = keyof typeof sections

type Extra = Partial<Omit<Person, 'uid' | 'name' | 'job' | 'slots'>>
type Row = [type: Type, name: string, job: string, slots: number, bars: Bar[], extra?: Extra]

const hp = (now: number, max = now): Bar[] => [{ prefix: 'HP', now, max }]
const hull = (now: number, max: number, shield: number): Bar[] => [
  { prefix: 'Hull', now, max },
  { prefix: 'Shield', now: shield, max: 20 },
]

function placeholder(index: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 300
  const context = canvas.getContext('2d')
  if (!context) return ''
  context.fillStyle = '#0d1820'
  context.fillRect(0, 0, 300, 300)
  const mark = document.createElement('canvas')
  mark.width = mark.height = 300
  paintPlaceholder(mark, index)
  context.drawImage(mark, 0, 0)
  return canvas.toDataURL()
}

const party = true
const partial = 'Partial Items Equipped'
// Only the partial one has been seen on the real page. The text for a complete fitout is a guess.
const complete = 'All Items Equipped'

const usual: Row[] = [
  [10, 'Rusk Adair', 'Dock guard', 1, hp(46, 80), { party, level: 3, gear: partial }],
  [10, 'Nessa Brandt', 'Field medic', 1, hp(64), { party, level: 2, gear: complete }],
  [11, 'Juniper', '', 2, hp(110, 120), { party, race: 'Marsh ox' }],
  [13, 'Plumb 12', '', 0.5, hull(38, 40, 5), { party, race: '' }],
  [10, 'Halden Roe', 'Dock guard', 1, hp(80), { gear: partial }],
  [10, 'Teo Lindqvist', 'Surveyor', 1, hp(12, 72), { level: 4, gear: complete }],
  [10, 'Tessaly Vorne', 'Surveyor', 1, hp(72), { owner: 'Corin Vale', taken: true, yours: false }],
  [10, 'Bram Tessel', 'Foreman', 1, hp(90), { owner: 'Corin Vale', side: 'Neutral', yours: false }],
  [11, 'Old Thistle', '', 2, hp(130), { race: 'Marsh ox' }],
  [13, 'Plumb 14', '', 0.5, hull(40, 40, 20), { race: '' }],
  [13, 'Plumb 15', '', 0.5, hull(9, 40, 0), { race: '' }],
]

const full: Row[] = [
  [10, 'Rusk Adair', 'Dock guard', 1, hp(80), { party, level: 3, gear: complete }],
  [10, 'Nessa Brandt', 'Field medic', 1, hp(64), { party, level: 2, gear: complete }],
  [11, 'Juniper', '', 2, hp(120), { party, race: 'Marsh ox' }],
  [13, 'Plumb 12', '', 0.5, hull(40, 40, 20), { party, race: '' }],
  [13, 'Plumb 14', '', 0.5, hull(40, 40, 20), { party, race: '' }],
  [10, 'Teo Lindqvist', 'Surveyor', 1, hp(20, 72), { party, level: 4, gear: partial }],
  [11, 'Sable', '', 2, hp(118, 120), { party, race: 'Marsh ox' }],
  ...['Halden Roe', 'Wren Calder', 'Dara Winslow', 'Marguerite Ashdown'].map((name): Row => [
    10,
    name,
    'Dock guard',
    1,
    hp(80),
    { party, gear: partial },
  ]),
  [10, 'Oren Pike', 'Surveyor', 1, hp(72)],
]

const longest = 'WarehouseNightWatchRepairPrototypeAssemblyNumber028'
const dense: Row[] = [
  [
    10,
    'Bartholomea Quillfeather of the Outer Lamplighters',
    'Quartermaster and harbor surveyor',
    1,
    hp(58, 96),
    { party, level: 5, gear: partial },
  ],
  ...Array.from({ length: 6 }, (_, index): Row => [
    13,
    `Plumb ${12 + index}`,
    '',
    0.5,
    hull(40 - index * 6, 40, 20 - index * 3),
    { party, race: '' },
  ]),
  [13, longest, '', 0.5, hull(40, 40, 20), { party, race: '' }],
  ...Array.from({ length: 24 }, (_, index): Row => [
    10,
    `${['Halden', 'Wren', 'Dara', 'Teo', 'Oren', 'Nessa'][index % 6]} ${['Roe', 'Calder', 'Winslow', 'Pike'][index % 4]}`,
    ['Dock guard', 'Surveyor', 'Field medic'][index % 3] ?? '',
    1,
    hp(80 - index * 3, 80),
    { level: (index % 5) + 1, gear: index % 2 ? partial : complete },
  ]),
  [11, 'Old Thistle', '', 2, hp(130), { race: 'Marsh ox' }],
]

export function people(scenario: string | null): Person[] {
  if (scenario === 'solo') return []
  const rows = scenario === 'full' ? full : scenario === 'dense' ? dense : usual
  const pictures = { 10: placeholder(1), 11: placeholder(2), 13: placeholder(4) }
  const usually = {
    race: 'Human',
    level: 1,
    owner: you,
    gear: '',
    party: false,
    taken: false,
    yours: true,
    side: 'Friend' as const,
  }
  return rows.map(([type, name, job, slots, bars, extra], index) =>
    Object.assign(
      { uid: `${type}:${40_201 + index}`, name, job, slots, bars, picture: pictures[type] },
      usually,
      extra,
    ),
  )
}

export const orders = [
  [
    'kick',
    'Party: Kick from Party',
    'Removes the selected entities from your party. This only works on entities that are already within your party.',
  ],
  [
    'tactics_spread',
    'Party: Tactics - Spread Fire',
    'Your party will target many different enemies per round.',
  ],
  [
    'tactics_focus',
    'Party: Tactics - Focus Fire',
    'Your party will focus on only one target each per round.',
  ],
  ['board', 'Command: Board Entity', 'Order the selected entities to board the selected entity.'],
  [
    'bulk_room_movement',
    'Command: Move to Room',
    'Orders the selected entities to move to a specific room.',
  ],
  ['fitout_drop_only', 'Fitout: Drop All', 'Commands the selected NPCs to drop all items.'],
  [
    'fitout_drop_pickup',
    'Fitout: Drop and Pickup',
    'Commands the selected NPCs to drop any unnecessary items and pickup ones in their fitout.',
  ],
  [
    'fitout_pickup_only',
    'Fitout: Pickup Only',
    'Commands the selected NPCs to pickup any new items in their fitout.',
  ],
] as const
