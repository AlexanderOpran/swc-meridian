import { paintPlaceholder } from '../placeholder'

export interface Bar {
  prefix: 'HP' | 'Hull' | 'Shield'
  now: number
  max: number
}

export interface Member {
  type: string
  name: string
  bars: Bar[]
  picture: string
}

export interface Group {
  /** The type in front of the colon: 10 is an NPC, 11 a creature, 13 a droid. */
  uid: string
  name: string
  owner: string
  /** Only “Red” has been seen. The other two follow the pictures in Room Travel. */
  mark: 'Red' | 'Green' | 'Purple'
  friendly: boolean
  x: number
  y: number
  range: number
  slots: number
  members: Member[]
}

export interface Arm {
  type: string
  name: string
  /** The page keeps these as markup in an attribute. */
  stats: string
  pictures: string[]
}

export interface Fighter {
  uid: string
  delay: boolean
  bars: Bar[]
  picture: string
  mounts: { label: string; arms: Arm[] }[]
  /** The page gives a key to those whose gear can be changed from afar. */
  managed: boolean
}

const pictures = new Map<string, string>()
/** Neutral marks on a dark ground. They stand in for every picture of the game. */
function picture(index: number, ground = '#0d1820') {
  const known = pictures.get(index + ground)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 300
  const context = canvas.getContext('2d')
  if (!context) return ''
  context.fillStyle = ground
  context.fillRect(0, 0, 300, 300)
  const mark = document.createElement('canvas')
  mark.width = mark.height = 300
  paintPlaceholder(mark, index)
  context.drawImage(mark, 0, 0)
  const url = canvas.toDataURL()
  pictures.set(index + ground, url)
  return url
}

const hp = (now: number, max = now): Bar[] => [{ prefix: 'HP', now, max }]
const hull = (now: number, max: number, shield: number, most = 40): Bar[] => [
  { prefix: 'Hull', now, max },
  { prefix: 'Shield', now: shield, max: most },
]

type Row = [name: string, owner: string, spot: [x: number, y: number, range: number]]
type Crew = [type: string, name: string, bars: Bar[]][]

const types: Readonly<Record<string, [id: number, art: number, slots: number]>> = {
  'Marsh ox': [11, 2, 6],
  'Fen stalker': [11, 5, 2],
  Human: [10, 1, 1],
  'Warden droid': [13, 4, 1],
}

let last = 0
function group(
  [name, owner, [x, y, range]]: Row,
  crew: Crew,
  mark: Group['mark'] = 'Red',
  friendly = mark === 'Green',
): Group {
  const [id, , size] = types[crew[0]?.[0] ?? ''] ?? [10, 1, 1]
  last += 1
  return {
    uid: `${id}:${70_410 + last}`,
    name,
    owner,
    mark,
    friendly,
    x,
    y,
    range,
    slots: size * crew.length,
    members: crew.map(([type, called, bars]) => ({
      type,
      name: called,
      bars,
      picture: picture(types[type]?.[1] ?? 0),
    })),
  }
}

const wild = 'Hostile NPC'
const herd = (count: number, wounds: readonly number[] = []): Crew =>
  Array.from({ length: count }, (_, index) => [
    'Marsh ox',
    index ? 'Marsh Ox' : 'Alpha Marsh Ox',
    hp(1320 - (wounds[index] ?? 0), 1320),
  ])

const usual = () => [
  group(['Alpha Marsh Ox', wild, [1, 13, 3]], herd(2, [23, 38])),
  group(['Dagan Roe', 'Corin Vale', [4, 11, 1]], [['Human', 'Dagan Roe', hp(19, 80)]]),
  group(
    ['Old Nettle', wild, [2, 6, 7]],
    [
      ['Fen stalker', 'Old Nettle', hp(212, 240)],
      ['Fen stalker', 'Fen Stalker', hp(240)],
      ['Fen stalker', 'Fen Stalker', hp(64, 240)],
    ],
  ),
  group(['Warden 7', 'Corin Vale', [7, 9, 5]], [['Warden droid', 'Warden 7', hull(96, 120, 0)]]),
  group(['Bram Tessel', 'Ada Winslow', [5, 12, 2]], [['Human', 'Bram Tessel', hp(90)]], 'Purple'),
  group(['Teo Lindqvist', 'Ilen Marsh', [3, 12, 1]], [['Human', 'Teo Lindqvist', hp(72)]], 'Green'),
  group(
    ['Nessa Brandt', 'Ilen Marsh', [3, 11, 0]],
    [
      ['Human', 'Nessa Brandt', hp(58, 64)],
      ['Warden droid', 'Lamp 3', hull(40, 40, 20, 20)],
    ],
    'Green',
  ),
]

const longest = 'WarehouseNightWatchRepairPrototypeAssemblyNumber028'
const dense = () => [
  group(['Alpha Marsh Ox', wild, [1, 13, 3]], herd(8, [23, 38, 0, 611, 1204, 0, 7, 320])),
  group(['Dagan Roe', 'Corin Vale', [4, 11, 1]], [['Human', 'Dagan Roe', hp(19, 80)]]),
  group([longest, 'Corin Vale', [7, 9, 5]], [['Warden droid', longest, hull(96, 120, 12)]]),
  group(
    ['Bartholomea Quillfeather of the Outer Lamplighters', 'Corin Vale', [9, 9, 6]],
    [
      ['Human', 'Bartholomea Quillfeather of the Outer Lamplighters', hp(96)],
      ['Human', 'Oren Pike', hp(80)],
      ['Human', 'Wren Calder', hp(44, 80)],
      ['Warden droid', 'Warden 9', hull(120, 120, 40)],
    ],
  ),
  ...Array.from({ length: 11 }, (_, index) =>
    group(
      [
        `${['Halden', 'Dara', 'Marlo', 'Sunniva'][index % 4]} ${['Roe', 'Calder', 'Winslow'][index % 3]}`,
        index % 2 ? 'Corin Vale' : wild,
        [2 + index, 14 - (index % 5), [3, 4, 3, 8, 12, 3, 5, 3, 3, 7, 12][index] ?? 1],
      ],
      [
        [
          'Human',
          `${['Halden', 'Dara', 'Marlo', 'Sunniva'][index % 4]} ${['Roe', 'Calder', 'Winslow'][index % 3]}`,
          hp(80 - index * 7, 80),
        ],
      ],
      index % 4 === 2 ? 'Purple' : 'Red',
    ),
  ),
  group(['Old Nettle', wild, [2, 6, 7]], [['Fen stalker', 'Old Nettle', hp(212, 240)]]),
  group(['Teo Lindqvist', 'Ilen Marsh', [3, 12, 1]], [['Human', 'Teo Lindqvist', hp(72)]], 'Green'),
]

export function targets(scenario: string | null): Group[] {
  last = 0
  if (scenario === 'empty') return []
  if (scenario === 'single') return [group(['Alpha Marsh Ox', wild, [1, 13, 3]], herd(2, [23, 38]))]
  return scenario === 'dense' ? dense() : usual()
}

type Stats = [
  kind: string,
  power: number,
  hits: number,
  low: number,
  high: number,
  optimum: number,
  drop: number,
  tracking: number,
]
const stats = ([kind, power, hits, low, high, optimum, drop, tracking]: Stats) =>
  `<ul>${[
    ['Damage Type', kind],
    ['Firepower', power],
    ['Maximum Hits', hits],
    ['Minimum Damage', low],
    ['Maximum Damage', high],
    ['Optimum Range', optimum],
    ['Drop Off', drop],
    ['Tracking', tracking],
  ]
    .map(([label, value]) => `<li>${label}: ${value}</li>`)
    .join('')}</ul>`

const carbine: Stats = ['Energy (Personal)', 11, 5, 5, 8, 3, 4.5, 1]
const pistol: Stats = ['Energy (Personal)', 7, 5, 4, 6, 2, 4.5, 1]
const arm = (type: string, name: string, art: number, about: Stats): Arm => ({
  type,
  name,
  stats: stats(about),
  pictures: [picture(art, '#101c25')],
})
const arms = {
  carbine: () => arm('Dock carbine', 'Found on Pier Nine', 3, carbine),
  pistol: () => arm('Flare pistol', 'Night Watch Secondary', 1, pistol),
  lance: () =>
    arm('Survey lance', 'Survey lance', 5, ['Projectile (Personal)', 16, 2, 9, 14, 9, 2, 3]),
  hook: () => arm('Boarding hook', 'Rusk’s Hook', 0, ['Melee', 5, 3, 2, 12, 0, 1, 5]),
  pair: (): Arm => ({
    ...arm('Flare pistol', 'Matched pair', 1, pistol),
    pictures: [picture(1, '#101c25'), picture(1, '#101c25')],
  }),
}

const you = '1:40200'
const squadron: Fighter[] = [
  {
    uid: you,
    delay: true,
    bars: hp(39),
    picture: picture(3),
    mounts: [{ label: 'Primary', arms: [arms.carbine()] }],
    managed: false,
  },
  {
    uid: '10:40201',
    delay: false,
    bars: hp(46, 80),
    picture: picture(1),
    mounts: [
      { label: 'Primary', arms: [arms.lance()] },
      { label: 'Secondary', arms: [arms.pistol()] },
    ],
    managed: true,
  },
  {
    uid: '10:40202',
    delay: true,
    bars: hp(80),
    picture: picture(2),
    mounts: [
      { label: 'Primary', arms: [arms.carbine()] },
      { label: 'Secondary', arms: [arms.hook()] },
    ],
    managed: true,
  },
]

export function fighters(scenario: string | null): Fighter[] {
  const [leader] = squadron
  if (scenario === 'unarmed' && leader) return [{ ...leader, mounts: [] }]
  if (scenario !== 'dense') return squadron
  return [
    ...squadron,
    ...Array.from({ length: 5 }, (_, index): Fighter => ({
      uid: `${index === 4 ? 13 : 10}:${40_210 + index}`,
      delay: index % 3 === 0,
      bars: index === 4 ? hull(31, 120, 12) : hp(80 - index * 24, 80),
      picture: picture(index === 4 ? 4 : 1),
      mounts:
        index === 3
          ? []
          : [
              { label: 'Primary', arms: [index % 2 ? arms.pair() : arms.carbine()] },
              ...(index === 1 ? [{ label: 'Secondary', arms: [arms.hook(), arms.pistol()] }] : []),
            ],
      managed: true,
    })),
  ]
}

export const own = you
