import { illustration } from './equipment'

const kinds = {
  scanner: { type: 'Survey scanner', slot: 'Belt' },
  respirator: { type: 'Rebreather', slot: 'Face' },
  carryCase: { type: 'Field case', slot: 'Back' },
  cell: { type: 'Power cell', slot: 'Utility' },
  gauntlet: { type: 'Work gauntlet', slot: 'Hand' },
  beacon: { type: 'Survey beacon', slot: 'Utility' },
}

export interface Item {
  id: string
  type: string
  art: string
  name: string
  group: string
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
  return specimens.map(([kind, name, group, location, room, condition], index) => ({
    type: kinds[kind].type,
    art: illustration(kind),
    slot: kinds[kind].slot,
    id: String(70100 + index),
    name,
    group,
    location,
    room,
    condition,
  }))
}
