import { illustration } from './equipment'

const kinds = {
  scanner: { type: 'Survey scanner', slot: 'Belt' },
  respirator: { type: 'Rebreather', slot: 'Face' },
  carryCase: { type: 'Field case', slot: 'Back' },
  cell: { type: 'Power cell', slot: 'Utility' },
  gauntlet: { type: 'Work gauntlet', slot: 'Hand' },
  beacon: { type: 'Survey beacon', slot: 'Utility' },
}

/** Location lines as the game writes them. All names are fictional. */
export interface Whereabouts {
  /** The place is a person who carries the item. */
  carrier?: true
  /** The ship or building around the item. */
  inside?: { words: string; type: string; id: string; name?: string }
  sector: string
  system: string
  at: string
  planet?: string
  on?: string
  ground?: string
}

export const places: Readonly<Record<string, Whereabouts>> = {
  'Aster Vale': {
    carrier: true,
    inside: {
      words: 'Passenger in',
      type: 'Morrow-class Courier',
      id: '88101',
      name: 'Morrow Lantern',
    },
    sector: 'Tarn Reach',
    system: 'Bellshore',
    at: '-4, 118',
    planet: 'Bellshore Prime',
    on: '12, 7',
    ground: '3, 9',
  },
  'Ember Quay': {
    inside: { words: 'Stored in', type: 'Repair Yard', id: '55210' },
    sector: 'Tarn Reach',
    system: 'Emberlight',
    at: '9, 102',
  },
  Farwater: {
    sector: 'Low Meridian',
    system: 'Farwater',
    at: '-31, 64',
    planet: 'Farwater',
    on: '6, 6',
  },
  'Silver Thread': {
    inside: { words: 'Stored in', type: 'Light Freighter', id: '88102' },
    sector: 'Tarn Reach',
    system: 'Bellshore',
    at: '-4, 118',
  },
}

export interface Item {
  id: string
  type: string
  art: string
  name: string
  /** Set by the player. The game shows “...” when it is empty. */
  info: string
  quartermaster: string
  location: string
  room: string
  condition: string
  slot: string
}

export function items(): Item[] {
  const specimens: [keyof typeof kinds, string, string, string, string, string][] = [
    ['scanner', 'Northline 4', 'Survey team', 'Aster Vale', 'Chart room', 'Ready'],
    ['respirator', 'Deepwell', 'Engineering', 'Ember Quay', 'Dock 3', 'Replace filter'],
    ['carryCase', 'Hearthlight', 'Survey team', 'Aster Vale', 'Cargo bay', 'Ready'],
    ['cell', 'Beacon reserve', 'Deck crew', 'Farwater', 'Locker 8', 'Low charge'],
    ['gauntlet', 'Blue forge', 'Engineering', 'Aster Vale', 'Workshop', 'Ready'],
    ['respirator', 'Gannet', 'Survey team', 'Silver Thread', 'Airlock', 'Ready'],
    ['beacon', 'Winter light', 'Deck crew', 'Ember Quay', 'Dock 2', 'Ready'],
    ['cell', 'Dawn relay', 'Engineering', 'Ember Quay', 'Battery room', 'Ready'],
    [
      'carryCase',
      'Samples from the western basin beyond the last relay on Bellshore',
      'Survey team',
      'Silver Thread',
      'Cargo bay',
      'Seal damaged',
    ],
    ['gauntlet', 'Emberhand', 'Deck crew', 'Farwater', 'Locker 9', 'Ready'],
    ['respirator', 'Sounding bell', 'Engineering', 'Aster Vale', 'Workshop', 'Ready'],
    ['scanner', 'Coastal survey', 'Survey team', 'Farwater', 'Dock 4', 'Low charge'],
    [
      'gauntlet',
      'DockworkerColdWeatherRepairPrototypeAssemblyNumber028',
      'Deck crew',
      'Silver Thread',
      'Locker 3',
      'Ready',
    ],
    ['carryCase', 'Field notes', 'Survey team', 'Ember Quay', 'Dock 2', 'Ready'],
    ['cell', 'Landing lights', 'Deck crew', 'Aster Vale', 'Cargo bay', 'Ready'],
  ]
  return specimens.map(([kind, name, info, location, room, condition], index) => ({
    type: kinds[kind].type,
    art: illustration(kind),
    slot: kinds[kind].slot,
    id: String(70100 + index),
    name,
    info,
    quartermaster: index % 5 === 3 ? 'Mira Fen' : '',
    location,
    room,
    condition,
  }))
}
