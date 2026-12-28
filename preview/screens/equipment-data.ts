import { illustration } from '../equipment'
import { you } from './party-data'

type Art = Parameters<typeof illustration>[0]

export interface Thing {
  id: string
  name: string
  kind: Kind
  kg: number
  m3: number
  owner: string
  /** The code of its place on a body. Zero while nobody wears it. */
  at: number
  /** Who wears it. */
  wearer: string
  holds?: { kg: number; m3: number; maxKg: number; maxM3: number }
  flavor: string
}

export interface Kind {
  type: string
  category: string
  fits: number[]
  art: string
  details: string[]
}

export { you }
export const companion = 'Rusk Adair'
export const limits = { kg: 40, m3: 6 }
export const ids: Readonly<Record<string, string>> = {
  [you]: '1:4101',
  [companion]: '10:5120',
  'Kestrel Yard Works': '20:77',
}

/** The game's codes and names for the places, with their positions on the page. */
export const places = [
  { code: 64, name: 'Cloak', left: 5, top: 20 },
  { code: 8, name: 'Secondary', left: 5, top: 95 },
  { code: 512, name: 'Secondary Dual', left: 5, top: 155 },
  { code: 1, name: 'Head', left: 60, top: 5 },
  { code: 4, name: 'Chest', left: 60, top: 65 },
  { code: 32, name: 'Belt', left: 60, top: 125 },
  { code: 8192, name: 'Lower Body', left: 60, top: 185 },
  { code: 2, name: 'Back', left: 115, top: 20 },
  { code: 16, name: 'Primary', left: 115, top: 95 },
  { code: 1024, name: 'Primary Dual', left: 115, top: 155 },
  { code: 2048, name: 'Cybernetic implant', left: 170, top: 5 },
  { code: 128, name: 'Utility #1', left: 170, top: 65 },
  { code: 256, name: 'Utility #2', left: 170, top: 125 },
  { code: 16384, name: 'Custom #1', left: 170, top: 185 },
  { code: 32768, name: 'Custom #2', left: 170, top: 245 },
]
export const duals = [512, 1024]

export const sections = [
  'Medical',
  'Survival',
  'Tools',
  'Storage',
  'Clothing',
  'Armour',
  'Computers',
  'Cybernetics',
  'Weapons',
  'Trophies',
  'Lightsaber Parts',
  'Drugs',
]

export const actions = [
  ['equip_items', 'Equip Selected Items', 'Equips any selected items to your character.'],
  [
    'drop_items',
    'Drop Selected Items',
    'Drops any equipped items, or removes them from their containers.',
  ],
  [
    'empty_items',
    'Empty Selected Containers',
    'Unloads all items within the selected containers onto the ground',
  ],
  [
    'stow_items',
    'Stow Selected Items into',
    'Loads selected items into one or more containers. Containers are selected on the next page',
    'Stow Items',
  ],
  ['repackage_items', 'Repackage Items Into Crate', 'Recreates the items initial cargo crate.'],
  [
    'load_items',
    'Move Items: Load Entity',
    'Loads selected items into another entity, much like boarding.',
    'Load Items',
  ],
  [
    'bulk_room_movement',
    'Move Items: Into Room',
    'Moves all selected items into a room within the containing entity.',
    'Move Items To Room',
  ],
  ['merge_datacards', 'Datacards: Merge', 'Merges multiple datacards into a single datacard.'],
] as const

const kind = (
  type: string,
  category: string,
  art: Art,
  fits: number[],
  ...details: string[]
): Kind => ({ type, category, art: illustration(art), fits, details })

const kinds = {
  rebreather: kind('Rebreather', 'Survival', 'respirator', [1], 'Filter Life: 40 hours'),
  cowl: kind('Weather cowl', 'Clothing', 'respirator', [64]),
  vest: kind('Work vest', 'Armour', 'carryCase', [4], 'Armour: 6'),
  pack: kind('Field pack', 'Storage', 'carryCase', [2]),
  fieldCase: kind('Field case', 'Storage', 'carryCase', [2, 128, 256]),
  belt: kind('Tool belt', 'Storage', 'carryCase', [32]),
  scanner: kind('Survey scanner', 'Tools', 'scanner', [8, 16, 128, 256], 'Range: 400 m'),
  beacon: kind('Survey beacon', 'Tools', 'beacon', [32, 128, 256]),
  gauntlet: kind('Work gauntlet', 'Tools', 'gauntlet', [8, 16], 'Grip: 60 kg'),
  cutter: kind(
    'Arc cutter',
    'Weapons',
    'gauntlet',
    [2, 8, 16],
    'Damage Type: Energy (Personal)',
    'Maximum Hits: 4',
    'Optimum Range: 1',
  ),
  cell: kind('Power cell', 'Computers', 'cell', [16384, 32768]),
  trophy: kind('Regatta cup', 'Trophies', 'beacon', []),
}

interface Extra extends Partial<Pick<Thing, 'at' | 'wearer' | 'owner' | 'flavor'>> {
  stowed?: number
  maxKg?: number
  maxM3?: number
}
type Row = [kind: keyof typeof kinds, name: string, kg: number, m3: number, extra?: Extra]

const prototype = 'DockworkerColdWeatherRepairPrototypeAssemblyNumber028'
const usual: Row[] = [
  ['pack', 'Long haul', 5, 1.3, { at: 2, stowed: 12.3, maxKg: 20, maxM3: 1.2 }],
  ['rebreather', 'Gannet', 1.4, 0.075, { at: 1, flavor: 'It smells of salt and lamp oil.' }],
  ['vest', 'Work vest', 7.5, 0.12, { at: 4 }],
  ['scanner', 'Coastal survey', 2.6, 0.045, { at: 16 }],
  ['beacon', 'Winter light', 2.1, 0.03, { at: 128 }],
  ['rebreather', 'Deepwell', 1.7, 0.08, { at: 1, wearer: companion, owner: companion }],
  ['cutter', 'Emberhand', 3.6, 0.3, { at: 16, wearer: companion }],
  ['scanner', 'Northline 4', 2.8, 0.05],
  ['gauntlet', 'Blue forge', 3.6, 0.06],
  ['gauntlet', prototype, 4.1, 0.06, { owner: 'Kestrel Yard Works' }],
  ['beacon', 'Harbor pip', 0.8, 0.012],
  ['belt', 'Toolrunner', 2, 0.05, { stowed: 0, maxKg: 10, maxM3: 0.03 }],
  [
    'fieldCase',
    'Samples from the western basin beyond the last relay',
    27,
    0.6,
    { stowed: 21, maxKg: 25, maxM3: 0.5, owner: 'Kestrel Yard Works' },
  ],
  ['cowl', 'Storm lantern', 2.4, 0.2],
  ['cell', 'Dawn relay', 6.5, 0.02, { owner: companion }],
  ['cutter', 'Foundry spark', 3.4, 0.28],
  ['trophy', 'Third at Bellshore', 1.2, 0.01],
]

const scenarios: Readonly<Record<string, Row[]>> = {
  empty: [],
  // Weight just under its limit, volume over it.
  laden: [
    ...usual,
    ['cell', 'Ballast', 19, 0.4, { at: 16384 }],
    ['fieldCase', 'Chart chest', 1.2, 4.3, { at: 256, stowed: 0, maxKg: 25, maxM3: 4 }],
  ],
  dense: [
    ...usual,
    ...Array.from({ length: 40 }, (_, index): Row => {
      const [kindOf, , kg, m3] = usual[(index % 5) + 7] ?? ['cell', '', 1, 1]
      return [kindOf, `Locker ${String(index + 11)}`, kg, m3]
    }),
  ],
}

export function things(scenario: string | null): Thing[] {
  return (scenarios[scenario ?? ''] ?? usual).map(([name, own, kg, m3, extra = {}], index) => {
    const { stowed = 0, maxKg, maxM3 } = extra
    const thing: Thing = {
      id: String(81200 + index),
      name: own,
      kind: kinds[name],
      kg,
      m3,
      owner: extra.owner ?? you,
      at: extra.at ?? 0,
      wearer: extra.at ? (extra.wearer ?? you) : '',
      flavor: extra.flavor ?? '',
    }
    if (maxKg && maxM3)
      thing.holds = { kg: stowed, m3: (stowed / maxKg) * maxM3 * 0.8, maxKg, maxM3 }
    return thing
  })
}

const round = (value: number) => String(Number(value.toFixed(3)))
export const kilograms = (value: number) => `${round(value)} kg`
export const room = (value: number) =>
  value > 0 && value < 1 ? `${round(value * 1000)} L` : `${round(value)} m³`
export const cubic = (value: number) => `${round(value)} m³`
