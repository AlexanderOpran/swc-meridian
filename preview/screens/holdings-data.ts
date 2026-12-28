import { craft, fleet, self, type Craft, type Extra } from './ships-data'

/** One of the game's lists of property. They share a form and differ in roles, bars and facts. */
export interface Holdings {
  title: string
  /** The third tab, after Owned and Assigned. */
  tab: string
  /** Who is in charge, then who handles it. */
  roles: readonly string[]
  bars: readonly (readonly [tag: string, title: string])[]
  list: Craft[]
}

const sphere: Craft['place'] = {
  sector: 'Tessaly',
  system: ['Aster Vale', [-3, 41]],
  planet: ['Ember Quay', [12, 7]],
}
const field: Craft['place'] = { ...sphere, air: [9, 2] }
const harbor: Craft['place'] = {
  sector: 'Lower Mere',
  system: ['Farwater', [88, -120]],
  planet: ['Bellshore', [3, 9]],
}
const reach: Craft['place'] = { sector: 'Lower Mere', system: ['Silver Thread', [104, -96]] }
const hold = (type: string, name: string, room: string): Craft['place'] => ({
  sector: 'Tessaly',
  system: ['Aster Vale', [-3, 41]],
  inside: [type, name, room],
})
const tern = hold('Courier', 'Morning Tern', 'Cargo Bay')
const yard = hold('Shipyard', 'Kestrel Yard', 'Hall 4')

const nobody = ['', ''] as const
const crew = ['Pilot', 'Commander'].toReversed()
const staff = ['Manager', 'Operator']
const plates = [
  ['hull', 'Hull'],
  ['shield', 'Shields'],
  ['ionic', 'Ionic'],
] as const
const health = [['hp', 'HP']] as const

let id = 61200
const one = (
  name: string,
  type: string,
  limits: readonly [number, number, number],
  place: Craft['place'],
  people: readonly [string, string],
  extra: Extra = {},
) => craft(id++, name, type, place, people, extra, limits)

const vehicles = [
  one('Dune Finch', 'Survey crawler', [90, 40, 30], field, [self, 'Sera Quill'], {
    access: 'Crewlist',
  }),
  one('Old Ferry', 'Hover barge', [240, 0, 60], field, [self, ''], { hull: 131 }),
  one('Little Kite', 'Scout skiff', [45, 20, 15], tern, ['Tovi Arden', 'Tovi Arden']),
  one('Marsh Runner', 'Survey crawler', [90, 40, 30], harbor, ['Bram Holt', 'Bram Holt'], {
    shields: 12,
  }),
  one('Slow Tuesday', 'Cargo hauler', [320, 60, 80], harbor, [self, 'Nell Ostrand'], {
    tag: 'Convoy',
  }),
]
const droids = [
  one('Plumb 12', 'Repair droid', [40, 20, 0], tern, [self, '']),
  one('Plumb 14', 'Repair droid', [40, 20, 0], tern, [self, ''], { hull: 9, shields: 0 }),
  one('Ledger 3', 'Survey droid', [25, 10, 0], yard, ['Sera Quill', '']),
  one('Warden 7', 'Warden droid', [120, 40, 0], sphere, ['Bram Holt', '']),
]
const npcs = [
  one('Rusk Adair', 'Dock guard', [80, 0, 0], tern, [self, ''], {
    hull: 46,
    facts: [
      ['Race', 'Human'],
      ['Level', '3'],
    ],
  }),
  one('Nessa Brandt', 'Field medic', [64, 0, 0], tern, [self, ''], {
    facts: [
      ['Race', 'Human'],
      ['Level', '2'],
    ],
  }),
  one('Halden Roe', 'Dock guard', [80, 0, 0], yard, ['Sera Quill', ''], {
    facts: [
      ['Race', 'Human'],
      ['Level', '1'],
    ],
  }),
  one('Teo Lindqvist', 'Surveyor', [72, 0, 0], harbor, ['', ''], {
    facts: [
      ['Race', 'Human'],
      ['Level', '4'],
    ],
  }),
]
const creatures = [
  one('Juniper', 'Marsh ox', [120, 0, 0], field, nobody, { hull: 110 }),
  one('Old Thistle', 'Marsh ox', [130, 0, 0], field, nobody),
  one('Bramble', 'Ridge hound', [60, 0, 0], harbor, nobody),
  one('Sorrel', 'Fen stalker', [240, 0, 0], harbor, nobody),
]
const stations = [
  one('Kestrel Yard', 'Shipyard', [9200, 4100, 1800], sphere, [self, 'Bram Holt'], {
    access: 'All',
  }),
  one('Lantern Reach', 'Trading station', [7400, 3300, 1500], reach, ['Tovi Arden', ''], {
    shields: 0,
  }),
]
const facilities = [
  one('Pier Nine Outfitters', 'Shopping centre', [1400, 0, 0], sphere, [self, 'Sera Quill'], {
    access: 'All',
    facts: [['Income', '12,400 credits']],
  }),
  one('Lantern Works', 'Factory', [2600, 0, 0], sphere, [self, 'Nell Ostrand'], {
    hull: 2210,
    facts: [['Income', '0 credits']],
  }),
  one('Coldwell Mine', 'Mine', [900, 0, 0], harbor, ['Bram Holt', ''], {
    facts: [['Income', '3,150 credits']],
  }),
  one('Bellshore Clinic', 'Medical centre', [1100, 0, 0], harbor, [self, 'Teo Lindqvist'], {
    facts: [['Income', '840 credits']],
  }),
]
const materials = (
  [
    ['Ferrite', 1240, yard],
    ['Copper', 380, yard],
    ['Silica', 640, yard],
    ['Resin', 210, tern],
    ['Ferrite', 96, harbor],
  ] as const
).map(([name, amount, place]) =>
  one(name, 'Raw material', [0, 0, 0], place, nobody, {
    facts: [['Quantity', amount.toLocaleString('en-US') + ' tons']],
  }),
)

const known: Readonly<Record<string, Holdings>> = {
  Vehicles: { title: 'Vehicles', tab: 'Piloted', roles: crew, bars: plates, list: vehicles },
  Droids: {
    title: 'Droids',
    tab: 'Commanded',
    roles: ['Commander'],
    bars: plates.slice(0, 2),
    list: droids,
  },
  NPCs: { title: 'NPCs', tab: 'Commanded', roles: ['Commander'], bars: health, list: npcs },
  Creatures: { title: 'Creatures', tab: 'Handled', roles: [], bars: health, list: creatures },
  Stations: { title: 'Stations', tab: 'Operated', roles: staff, bars: plates, list: stations },
  Facilities: {
    title: 'Facilities',
    tab: 'Operated',
    roles: staff,
    bars: plates.slice(0, 1),
    list: facilities,
  },
  Cities: { title: 'Cities', tab: 'Governed', roles: [], bars: [], list: [] },
  Planets: { title: 'Planets', tab: 'Governed', roles: [], bars: [], list: [] },
  RawMaterials: { title: 'Raw Materials', tab: 'Managed', roles: [], bars: [], list: materials },
}

/** The list of the address, such as “?entityType=Vehicles”. Ships without one. */
export function holdings(type: string | null, scenario: string | null): Holdings {
  const kind = known[type ?? '']
  if (!kind)
    return { title: 'Ships', tab: 'Piloted', roles: crew, bars: plates, list: fleet(scenario) }
  const shown: Readonly<Record<string, number>> = { empty: 0, one: 1, few: 3 }
  return { ...kind, list: kind.list.slice(0, shown[scenario ?? '']) }
}
