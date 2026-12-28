import { illustration } from '../equipment'

type Art = Parameters<typeof illustration>[0]
const arts: readonly Art[] = ['scanner', 'respirator', 'carryCase', 'cell', 'gauntlet', 'beacon']

/** The order of the game's link row. The number is the category in its addresses. */
export const categories = [
  { id: 2, name: 'Ships' },
  { id: 3, name: 'Vehicles' },
  { id: 4, name: 'Facilities' },
  { id: 16, name: 'Materials' },
  { id: 5, name: 'Stations' },
  { id: 7, name: 'Cities' },
  { id: 13, name: 'Droids' },
  { id: 12, name: 'Items' },
] as const

export interface Kind {
  id: number
  name: string
  /** The chapter of the rules in the link beside the picture. */
  chapter: string
  listed: number
  art: string
  /** The game has no large picture of everything. */
  large: boolean
}

type Row = [name: string, chapter: string, listed: number]

const items: readonly Row[] = [
  ['Anchor Cloak', 'Clothing', 14],
  ['Aster Moss', 'Trophy', 3],
  ['Bellshore Shell', 'Trophy', 41],
  ['Breather', 'Survival', 7],
  ['Burn Gel', 'Medical_Items', 5120],
  ['Cargo Net', 'Storage', 964],
  ['Chart Slate', 'Computers', 6],
  ['Cold Weather Survival Backpack', 'Survival', 1],
  ['Deck Boots', 'Clothing', 58],
  ['Dockhand Vest', 'Armour', 312],
  ['Ember Beetle Wing', 'Trophy', 88],
  ['Field Dressing', 'Medical_Items', 7418],
  ['Field Pack', 'Storage', 26],
  ['Fern Lizard Tail', 'Trophy', 19],
  ['Flare Pistol', 'Projectile', 12],
  ['Fog Lamp', 'Tools', 4],
  ['Gannet Feather', 'Trophy', 205],
  ['Grapple Line', 'Tools', 33],
  ['Harbor Eel Skin', 'Trophy', 9],
  ['Hull Plate Armour', 'Armour', 2875],
  ['Lantern Crab Claw', 'Trophy', 16],
  ['Line Thrower', 'Heavy_Projectile', 2],
  ['Marsh Heron Beak', 'Trophy', 1],
  ['Night Moth Dust', 'Trophy', 62],
  ['Padded Gauntlets', 'Armour', 47],
  ['Pocket Relay', 'Computers', 3],
  ['Power Cell', 'Tools', 1190],
  ['Rebreather', 'Survival', 11],
  ['Repair Kit', 'Tools', 24],
  ['Salt Fox Fur', 'Trophy', 27],
  ['Signal Staff', 'Non-Projectile', 8],
  ['Splint', 'Medical_Items', 143],
  ['Storm Jacket', 'Clothing', 5],
  ['Survey Scanner', 'Tools', 18],
  ['Tide Pool Pearl', 'Trophy', 2],
  ['Training Baton', 'Non-Projectile', 21],
  ['Watch Cap', 'Clothing', 1],
]

const droids: readonly Row[] = [
  ['Courier Droid', 'Droids', 37],
  ['Survey Droid', 'Droids', 122],
  ['Welding Droid', 'Droids', 8],
]

const stock: Readonly<Record<number, readonly Row[]>> = {
  2: [['Harbor Tug', 'Cargo_Containers', 1]],
  4: [['Depot', 'Storage', 1]],
  12: items,
  13: droids,
  16: [
    ['Copper', 'Raw_Materials', 12],
    ['Quartz', 'Raw_Materials', 6],
  ],
}

/** A whole market has hundreds of types. The makers are as fictional as their goods. */
const makers = ['Northline', 'Kestrel', 'Farwater', 'Lowland', 'Ember Quay', 'Silver Thread']

export function listed(category: number, scenario: string | null): Kind[] {
  if (scenario === 'empty') return []
  const rows = stock[category] ?? []
  const all: Row[] =
    scenario === 'dense'
      ? rows.flatMap(([name, chapter, count]) => [
          [name, chapter, count],
          ...makers.map((maker, index): Row => [
            `${maker} ${name}`,
            chapter,
            1 + ((count * (index + 3)) % 97),
          ]),
        ])
      : [...rows]
  return all
    .toSorted(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([name, chapter, count], index) => ({
      id: category * 1000 + index,
      name,
      chapter,
      listed: count,
      art: illustration(arts[(index * 5 + name.length) % arts.length] ?? 'cell'),
      large: index % 9 !== 4,
    }))
}
