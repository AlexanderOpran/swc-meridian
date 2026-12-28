// Invented people, animals and craft on invented ground. The shapes follow the player's own pages.
import { paintPlaceholder } from '../placeholder'

export const pitch = 20
export const side = 22

const bytes = (width: number, height: number, body: string) =>
  URL.createObjectURL(
    new Blob(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
      ],
      { type: 'image/svg+xml' },
    ),
  )

const colors = { Green: '#39d353', Red: '#ff4a3d', Purple: '#b07cf0' } as const
type Color = keyof typeof colors
const shapes: Readonly<Record<string, string>> = {
  character: '<circle cx="20" cy="11" r="6"/><path d="M10 35V24q0-6 10-6t10 6v11z"/>',
  creature: '<path d="M6 25q4-11 15-10l6-7 6 2-2 7q3 3 2 8l-3 10h-4l-1-7H15l-2 7H9z"/>',
  ship: '<path d="M20 3l14 31-14-7-14 7z"/>',
  vehicle:
    '<path d="M4 25l5-10h20l7 10v6H4z"/><circle cx="12" cy="32" r="4"/><circle cx="28" cy="32" r="4"/>',
}
const drawn = new Map<string, string>()
/** The end of the address is what the game's own pictures are called. */
export function sign(kind: string, color: Color, many = false): string {
  const name = `${kind}/${many ? 'Multi_' : ''}${color}.svg`
  const shape = shapes[kind] ?? shapes.ship
  const body = many
    ? `<g transform="translate(-6 -3) scale(.8)" opacity=".62">${shape}</g><g transform="translate(9 8) scale(.8)">${shape}</g>`
    : shape
  const url = drawn.get(name) ?? bytes(40, 40, `<g fill="${colors[color]}">${body}</g>`)
  drawn.set(name, url)
  return `${url}#/scanners/${name}`
}

const tufts = Array.from({ length: 26 }, (_, index) => {
  const [x, y] = [(index * 37) % 116, (index * 53) % 112]
  return `<path d="M${x} ${y + 9}l4-9 4 9z" fill="${index % 3 ? '#4d6b4a' : '#5d7d56'}"/>`
}).join('')
const stones = Array.from({ length: 18 }, (_, index) => {
  const [x, y] = [(index * 61 + 9) % 118, (index * 29 + 5) % 116]
  return `<circle cx="${x}" cy="${y}" r="${1.5 + (index % 3)}" fill="#8d9086"/>`
}).join('')
export const terrain = bytes(
  120,
  120,
  `<rect width="120" height="120" fill="#6f7a63"/>${stones}${tufts}`,
)
export const halo = bytes(
  40,
  40,
  '<circle cx="20" cy="20" r="17" fill="none" stroke="#39d353" stroke-width="3"/>',
)
export function picture(index: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 200
  paintPlaceholder(canvas, index)
  return canvas.toDataURL()
}

export interface Bar {
  readonly tag: string
  readonly prefix: string
  readonly now: number
  readonly max: number
}
export interface Being {
  readonly uid: string
  readonly name: string
  readonly kind: string
  readonly mark: 'Friend' | 'Enemy' | 'Neutral'
  readonly owner: string
  readonly state?: string
  readonly bars: readonly Bar[]
  readonly deeds: readonly string[]
  readonly art: number
}
export interface Pack {
  readonly name: string
  readonly x: number
  readonly y: number
  readonly icon: string
  readonly beings: readonly Being[]
}
export interface Place {
  readonly here: { readonly x: number; readonly y: number }
  readonly party: string
  readonly status: string
  readonly packs: readonly Pack[]
  readonly shots: readonly { readonly from: Point; readonly to: Point }[]
  /** The squares of a walk under way. */
  readonly path?: readonly Point[]
  readonly reach: number
}
type Point = { readonly x: number; readonly y: number }

let count = 0
const hp = (now: number, max: number): Bar => ({ tag: 'hp-bar3', prefix: 'HP', now, max })
function being(
  name: string,
  kind: string,
  mark: Being['mark'],
  owner: string,
  bars: readonly Bar[],
  extra: Partial<Being> = {},
): Being {
  count += 1
  const deeds = mark === 'Friend' ? [] : ['Attack']
  return { uid: `11:${count}`, name, kind, mark, owner, bars, deeds, art: count, ...extra }
}

const you = 'Tamsin Kade'
const party = (x: number, y: number, now = 46): Pack => ({
  name: `${you}'s party (1 Character, 1 NPC)`,
  x,
  y,
  icon: sign('character', 'Green', true),
  beings: [
    being(you, 'Human', 'Friend', '', [hp(now, 46)], { state: 'Fire Delay' }),
    being('Rusk Adair', 'Human Rifleman', 'Friend', you, [hp(61, 80)]),
  ],
})
const craft = (x: number, y: number): Pack => ({
  name: 'Slate Heron (1 Ship)',
  x,
  y,
  icon: sign('ship', 'Green'),
  beings: [
    being(
      'Slate Heron',
      'Courier',
      'Friend',
      you,
      [
        { tag: 'hull-bar3', prefix: 'Hull', now: 118, max: 120 },
        { tag: 'shield-bar3', prefix: 'Shield', now: 60, max: 60 },
      ],
      { deeds: ['Board'] },
    ),
  ],
})
const pack = (name: string, x: number, y: number, healths: readonly number[]): Pack => ({
  name: `Pack of ${name} (${healths.length} Creatures)`,
  x,
  y,
  icon: sign('creature', 'Red', true),
  beings: healths.map((now, index) =>
    being(`${name} ${index + 1}`, name, 'Enemy', 'Hostile', [hp(now, 900)], {
      art: 40,
      ...(index ? {} : { state: 'AI: Idle' }),
    }),
  ),
})

export function place(scenario: string | null): Place {
  count = 0
  const calm: Place = {
    here: { x: 6, y: 11 },
    party: '1 + 1',
    status: 'Safe',
    packs: [party(6, 11), craft(5, 10), pack('Ridge Hound', 11, 7, [900, 884])],
    shots: [],
    reach: 7,
  }
  if (scenario === 'fight')
    return {
      ...calm,
      packs: [party(6, 11, 31), craft(5, 10), pack('Ridge Hound', 10, 8, [612, 884])],
      shots: [{ from: { x: 6, y: 11 }, to: { x: 10, y: 8 } }],
    }
  if (scenario === 'dense')
    return {
      here: { x: 10, y: 11 },
      party: '1 + 7',
      status: 'Hostile',
      reach: 8,
      packs: [
        party(10, 11, 12),
        craft(9, 12),
        pack('Ridge Hound', 13, 8, [900, 884, 120, 40, 700]),
        pack('Marsh Strider', 6, 7, [310, 644]),
        pack('Ridge Hound', 14, 13, [77]),
        ...[4, 8, 15, 12].map((x, index): Pack => ({
          name: `Caravan ${index + 1} (1 Vehicle)`,
          x,
          y: 14 + (index % 3),
          icon: sign('vehicle', 'Purple'),
          beings: [
            being(`Dust Crawler ${index + 1}`, 'Hauler', 'Neutral', 'Orrin Vale', [
              { tag: 'hull-bar3', prefix: 'Hull', now: 80, max: 90 },
            ]),
          ],
        })),
      ],
      shots: [
        { from: { x: 10, y: 11 }, to: { x: 13, y: 8 } },
        { from: { x: 6, y: 7 }, to: { x: 10, y: 11 } },
        { from: { x: 14, y: 13 }, to: { x: 14, y: 13 } },
      ],
    }
  if (scenario === 'walking')
    return {
      ...calm,
      path: [6, 7, 8, 9, 10].map((x, index) => ({ x, y: 11 - Math.max(0, index - 1) })),
    }
  if (scenario === 'empty') return { ...calm, packs: [party(6, 11)], reach: 0 }
  return calm
}

/** Rows of squares around the player, as wide as the sensors see there. */
export function strips({ here, reach }: Place) {
  if (!reach) return []
  return Array.from({ length: side }, (_, y) => {
    const half = Math.floor(Math.sqrt(Math.max(0, (reach + 0.5) ** 2 - (y - here.y) ** 2)))
    const from = Math.max(0, here.x - half)
    const to = Math.min(side - 1, here.x + half)
    return { y, x: from, width: Math.abs(y - here.y) > reach ? 0 : to - from + 1 }
  }).filter(({ width }) => width > 0)
}
