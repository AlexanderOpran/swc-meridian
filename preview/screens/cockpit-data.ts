export interface World {
  id: number
  name: string
  x: number
  y: number
  /** Squares along one edge of its map. */
  size: number
}
export interface System {
  id: number
  name: string
  x: number
  y: number
  worlds: World[]
}
export interface Sector {
  id: number
  name: string
  systems: System[]
}

export const farwater: World = { id: 31, name: 'Farwater', x: 7, y: 9, size: 10 }
export const aster: System = {
  id: 21,
  name: 'Aster',
  x: 4,
  y: -120,
  worlds: [farwater, { id: 32, name: 'Little Farwater', x: 12, y: 3, size: 4 }],
}
export const reach: Sector = {
  id: 11,
  name: 'Lantern Reach',
  systems: [
    aster,
    {
      id: 22,
      name: 'Ember',
      x: 9,
      y: -131,
      worlds: [{ id: 33, name: 'Ember Quay', x: 5, y: 12, size: 8 }],
    },
  ],
}
export const sectors: Sector[] = [
  { id: 10, name: 'Hollow Marches', systems: [] },
  reach,
  {
    id: 12,
    name: 'Tidewrack',
    systems: [{ id: 23, name: 'Kestrel', x: -44, y: 210, worlds: [] }],
  },
]

/** A bar of the page: its label, what is left, what it was built with, and a unit. */
export type Bar = [label: string, now: number, max: number, unit?: string]

export interface Weapon {
  name: string
  count: number
  facts: string[]
}

export interface Craft {
  name: string
  type: string
  id: number
  owner: string
  commander: string
  pilot: string
  infotext: string
  squadron: string
  infantry: string
  government: string
  guards: [hull: Bar, shields: Bar, ionic: Bar]
  motion: Bar[]
  range: number
  marks: string[]
  cargo: Bar[]
  size: string[]
  weapons: Weapon[]
}

const courier: Craft = {
  name: 'Long Tide',
  type: 'Halden Light Courier',
  id: 2041,
  owner: 'Aster Vale',
  commander: 'Aster Vale',
  pilot: 'Ilen Marsh',
  infotext: '...',
  squadron: '1 + 2',
  infantry: '2 / 8',
  government: 'Lantern Compact',
  guards: [
    ['Hull', 206, 220],
    ['Shields', 140, 140],
    ['Ionic', 61, 80],
  ],
  motion: [
    ['Sublight Speed', 70, 70],
    ['Hyperspeed', 3, 3],
    ['Maneuverability', 2.5, 2.5],
    ['Sensors', 2, 2],
  ],
  range: 2,
  marks: ['Landing Capacity', 'Repulsors'],
  cargo: [
    ['Passengers', 3, 9],
    ['Used Weight Capacity', 42, 60, 'T'],
    ['Remaining Weight Capacity', 18, 60, 'T'],
    ['Used Volume Capacity', 36, 180, 'm³'],
    ['Remaining Volume Capacity', 144, 180, 'm³'],
  ],
  size: ['Length: 24.0 m', 'Weight: 260 Tons', 'Volume: 3,100 m³'],
  weapons: [
    {
      name: 'Light Laser',
      count: 2,
      facts: [
        'Damage Type: Energy (Light)',
        'Firepower: 8',
        'Maximum Hits: 2',
        'Minimum Damage: 6',
        'Maximum Damage: 11',
        'Optimum Range: 2',
        'Drop Off: 1.5',
        'Tracking: 4',
      ],
    },
    {
      name: 'Tow Beam',
      count: 1,
      facts: ['Damage Type: None', 'Firepower: 1', 'Optimum Range: 1'],
    },
  ],
}

/** An old hull in the yard: nobody at the controls, nothing to shoot with, a full hold. */
const barge: Craft = {
  ...courier,
  name: 'Silver Thread',
  type: 'Marrow Ore Barge',
  id: 2077,
  commander: 'None',
  pilot: 'None',
  infotext: 'Waiting for a new keel',
  squadron: '1 + 0',
  infantry: '0 / 0',
  government: '',
  guards: [
    ['Hull', 58, 640],
    ['Shields', 0, 90],
    ['Ionic', 45, 120],
  ],
  marks: [],
  cargo: [
    ['Passengers', 0, 2],
    ['Used Weight Capacity', 9000, 9000, 'T'],
    ['Remaining Weight Capacity', 0, 9000, 'T'],
  ],
  weapons: [],
}

export const craft = (scenario: string | null) => (scenario === 'docked' ? barge : courier)

const svg = (width: number, height: number, body: string) =>
  URL.createObjectURL(
    new Blob(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
      ],
      { type: 'image/svg+xml' },
    ),
  )
const square = (color: string, marks: string) =>
  svg(50, 50, `<rect width="50" height="50" fill="${color}"/>${marks}`)
const strokes = (color: string, path: string) =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`

/** Plain marks in place of the game's pictures. */
export const pictures = {
  sea: square('#28506b', strokes('#32607d', 'M6 14q6-5 12 0M28 30q6-5 12 0M10 42q6-5 12 0')),
  land: square('#6f8a63', strokes('#7f9b71', 'M10 14v5M32 9v5M22 30v5M40 36v5')),
  rock: square('#75767d', strokes('#8a8b93', 'M8 20l6-8 6 8M26 40l7-10 8 10')),
  town: square(
    '#8e8576',
    '<path d="M8 10h14v12H8zM28 8h12v20H28zM10 30h12v12H10z" fill="#5f584d"/>',
  ),
  craft: svg(50, 50, '<path d="M25 8l14 32-14-8-14 8z" fill="#e8f1ee"/>'),
  target: svg(
    50,
    50,
    `<circle cx="25" cy="25" r="14" fill="none" stroke="#f3c969" stroke-width="3"/>${strokes('#f3c969', 'M25 4v12M25 34v12M4 25h12M34 25h12')}`,
  ),
  icon: svg(30, 30, strokes('#8fa6b3', 'M6 22L15 6l9 16z')),
  gun: svg(30, 30, strokes('#8fa6b3', 'M5 15h20M18 9l7 6-7 6')),
  ship: svg(
    100,
    100,
    `<rect width="100" height="100" fill="#0d1820"/>${strokes('#8fa6b3', 'M50 20l22 56-22-13-22 13zM50 20v43')}`,
  ),
  sky: svg(
    400,
    400,
    `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#3f5f86"/><stop offset=".62" stop-color="#d9b48f"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#a)"/><circle cx="286" cy="168" r="26" fill="#f7e3bf"/>
    <path d="M0 226l70-62 60 48 74-82 88 92 54-40 54 46v172H0z" fill="#5c6680"/>
    <path d="M0 262l96-34 110 30 92-38 102 34v146H0z" fill="#3a4a60"/><path d="M0 300h400v100H0z" fill="#2a3b4d"/>`,
  ),
  frame: svg(
    400,
    400,
    `<path d="M0 214L92 322h216L400 214v186H0z" fill="#121b23"/><path d="M0 206l96 112M400 206l-96 112M96 318h208" stroke="#43535f" stroke-width="7" fill="none"/>
    <path d="M168 340h64v40h-64z" fill="#1d3a3a"/>${strokes('#7fd1b9', 'M176 350h40M176 360h48M176 370h28')}`,
  ),
}

const rows = [
  '~~~~~~~~~~',
  '~~~..~~~~~',
  '~~.^.~~~~~',
  '~~..o~~~^.',
  '~~~~~~~~..',
  '~~~~~~~~~~',
  '~..~~~~~~~',
  '~.^^~~~~~~',
  '~~.~~~~~~~',
  '~~~~~~~~~~',
]
const kinds = { '~': 'sea', '.': 'land', '^': 'rock', o: 'land' } as const

export interface Patch {
  picture: string
  x: number
  y: number
  width: number
}
/** Squares of one kind in a row are one wide picture, as on the real map. */
export function terrain(size: number): Patch[] {
  return rows.slice(0, size).flatMap((row, y) => {
    const patches: (Patch & { kind: string })[] = []
    for (const [x, sign] of Array.from(row.slice(0, size)).entries()) {
      const kind = kinds[sign as keyof typeof kinds]
      const last = patches.at(-1)
      if (last?.kind === kind) last.width += 1
      else patches.push({ kind, picture: pictures[kind], x, y, width: 1 })
    }
    return patches
  })
}
export const town = { x: 4, y: 3 }
export const here = { x: 8, y: 3 }
/** The edge of what the sensors reach, in the page's own pixels. */
export const reachEdge = 'M175 25H250M175 125H250M175 25V125'
