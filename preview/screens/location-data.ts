import { paintPlaceholder } from '../placeholder'

export type Side = 'north' | 'east' | 'south' | 'west'

export interface FictionalRoom {
  id: number
  column: number
  row: number
  /** The page names only the room that the player is in. */
  name: string
  /** The word on the overlay of the map, such as “Cockpit”. Most rooms have none. */
  use: string
  about: string
  /** The room behind each door, and whether the map draws the door open. */
  doors: Partial<Record<Side, { to: number; open: boolean }>>
}

export interface Bar {
  prefix: string
  now: number
  max: number
}

export interface Neighbor {
  uid: string
  name: string
  /** Player characters have no page of their own here. */
  page: boolean
  race: string
  job: string
  owner: string
  mark: string
  bars: Bar[]
  /** The room that this one stands in. */
  at: number
  talks: boolean
  guest: boolean
}

export interface Scene {
  craft: string
  floor: string
  seats: number
  rooms: FictionalRoom[]
  at: number
  /** Rooms that the left column lists by name. */
  shortcuts: number[]
  people: Neighbor[]
  party: string
  underway: string
}

const you = 'Ilen Marsh'

/** Letters are rooms. A line between two of them is an open door, “x” is a door that is shut. */
function draw(plan: string, legend: Record<string, [name: string, use?: string, about?: string]>) {
  const lines = plan.split('\n').filter((line) => line.trim())
  const at = (x: number, y: number) => lines[y]?.[x]?.trim() ?? ''
  const isRoom = (sign: string) => /^[A-Za-w]$/u.test(sign)
  const ids = new Map<string, number>()
  for (const [y, line] of lines.entries())
    for (const [x, sign] of Array.from(line).entries())
      if (isRoom(sign)) ids.set(`${x} ${y}`, 401 + ids.size)
  return Array.from(ids, ([spot, id]): FictionalRoom => {
    const [x = 0, y = 0] = spot.split(' ').map(Number)
    const [name = 'Corridor', use = '', about = ''] = legend[at(x, y)] ?? []
    const doors: FictionalRoom['doors'] = {}
    const steps = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] } as const
    for (const side of ['north', 'east', 'south', 'west'] as const) {
      const [dx, dy] = steps[side]
      const door = at(x + dx, y + dy)
      const to = ids.get(`${x + 2 * dx} ${y + 2 * dy}`)
      if (door && to) doors[side] = { to, open: door !== 'x' }
    }
    return { id, column: x / 2, row: y / 2, name, use, about, doors }
  })
}

const gunship = draw(
  `
C-a-B
  |
b-E
| |
c-d-e
  |
  f`,
  {
    C: ['Cockpit', 'Cockpit'],
    E: ['Entrance', 'Entrance/Exit'],
    B: ['Infantry bay', 'Infantry Bay'],
    c: ['Galley', '', 'A table for six, bolted down after the last landing.'],
  },
)

const station = draw(
  `
D-a-b-c-H
  | |   |
S-d E-e-f
  | |   |
g-h-i-j-k-l
|   | |   |
M-m n W-o p
|   x     |
q-r-s-t-u-v
    |   |
    I   R`,
  {
    D: ['Docking bay', 'Docking Bay'],
    H: ['Hangar bay', 'Hangar Bay'],
    S: ['Security office', 'Security'],
    E: ['Entrance', 'Entrance/Exit'],
    M: ['Medical bay', 'Medical'],
    W: ['Workshop', 'Workshop'],
    I: ['Infantry bay', 'Infantry Bay'],
    R: ['Engine room', 'Engine Room'],
    i: ['Concourse', '', 'Shops, benches and the only clock on the station that is right.'],
  },
)

const hp = (now: number, max = now): Bar[] => [{ prefix: 'HP', now, max }]
const byUse = (rooms: FictionalRoom[], use: string) =>
  rooms.find((room) => room.use === use)?.id ?? 0
const byName = (rooms: FictionalRoom[], name: string) =>
  rooms.find((room) => room.name === name)?.id ?? 0

type Extra = Partial<Omit<Neighbor, 'uid' | 'name' | 'race' | 'job' | 'at'>>
let count = 0
function someone(name: string, race: string, job: string, at: number, extra: Extra = {}): Neighbor {
  count++
  return {
    uid: `${job ? 10 : 1}:${700 + count}`,
    name,
    page: !!job,
    race,
    job,
    owner: job ? you : '',
    mark: 'Friend',
    bars: hp(40),
    at,
    talks: true,
    guest: !!job,
    ...extra,
  }
}

function aboard(alone: boolean): Scene {
  const at = byUse(gunship, 'Cockpit')
  const bay = byUse(gunship, 'Infantry Bay')
  return {
    craft: 'Lantern-class gunship Quiet Ember',
    floor: 'Floor: Base',
    seats: 12,
    rooms: gunship,
    at,
    shortcuts: [byUse(gunship, 'Entrance/Exit'), bay],
    party: alone ? '1' : '1 + 2',
    underway: '',
    people: alone
      ? []
      : [
          someone(you, 'Human', '', at, { talks: false, bars: hp(38, 41) }),
          someone('Rusk Adair', 'Human', 'Rifleman', at, { bars: hp(80) }),
          someone('Tamsin Roe', 'Human', 'Medic', at, { bars: hp(17, 62), mark: 'Friend: Teal' }),
          someone('Oren Pike', 'Human', '', bay, { mark: 'Neutral: Tan', guest: true }),
        ],
  }
}

function large(): Scene {
  const at = byName(station, 'Concourse')
  const names = `Dara Winslow, Juniper Hale, Corin Vance, Mirela Stroud, Teo Lindqvist, Asha Brandt,
    Bram Osei, Wren Calloway, Ivo Marchetti, Sable Quill, Hollis Tern, Petra Novik, Lio Sandoval,
    Greta Holm, Nadir Ellis, Una Fairweather, Marlow Finch, Ezra Pell, Idris Kohl, Vesna Brook`
    .split(',')
    .map((name) => name.trim())
  const jobs = ['', 'Trader', 'Engineer', 'Rifleman', '']
  const marks = ['Neutral', 'Friend', 'Enemy: Orange', 'Neutral: Plum', 'Enemy']
  return {
    craft: 'Kestrel Yard',
    floor: 'Floor: Base',
    seats: 400,
    rooms: station,
    at,
    shortcuts: station.filter(({ use }) => use).map(({ id }) => id),
    party: '1 + 1',
    underway: '',
    people: [
      someone(you, 'Human', '', at, { talks: false, bars: hp(38, 41) }),
      someone('Rusk Adair', 'Human', 'Rifleman', at, { bars: hp(80) }),
      ...names.map((name, index) =>
        someone(name, 'Human', jobs[index % jobs.length] ?? '', at, {
          mark: marks[index % marks.length] ?? 'Neutral',
          owner: jobs[index % jobs.length] ? 'Kestrel Yard' : '',
          bars: hp(20 + ((index * 13) % 40), 60),
          page: false,
          guest: false,
        }),
      ),
    ],
  }
}

export function scene(scenario: string | null): Scene {
  count = 0
  if (scenario === 'dense') return large()
  const own = aboard(scenario === 'empty')
  return scenario === 'underway' ? { ...own, underway: 'In hyperspace to Aster Vale' } : own
}

const shades = {
  Friend: ['Cyan', 'Teal', 'Mint', 'White'],
  Enemy: ['Orange', 'Amber', 'Salmon', 'Maroon'],
  Neutral: ['Plum', 'Tan', 'Lavender', 'Clay'],
}
/** The hover panel of a mark: each stance on its own, then its shades. */
export const marks = Object.entries(shades).map(([stance, names]) =>
  [stance].concat(names.map((shade) => `${stance}: ${shade}`)),
)

export function picture(index: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 200
  paintPlaceholder(canvas, index)
  return canvas.toDataURL()
}
