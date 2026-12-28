import { storage } from 'wxt/utils/storage'

/**
 * One box, line of text or picture on a screen: x, y, width, height, corner radius and tone, in
 * whole pixels. A picture also has its code, so that the same picture can be found again.
 */
export type Mark = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  tone: number,
  art?: number,
]

/** What a skeleton is drawn from. It has no words, names or values. */
export interface Shape {
  /** Size of the window. Another width gives another layout. */
  readonly width: number
  readonly height: number
  /** Where the content begins, right of the rail and below the bar. */
  readonly left: number
  readonly top: number
  /** A page of the game without a Meridian screen. Its ground is dark in every theme. */
  readonly native: boolean
  readonly marks: readonly Mark[]
}

/**
 * Boxes get lighter the deeper they lie in others. Text, pictures and areas as wide as the page have
 * tones of their own.
 */
export const tones = { deepest: 3, text: 4, picture: 5, area: 6 } as const
const most = 900

const isWhole = (value: unknown, least: number, limit = 20_000): value is number =>
  Number.isInteger(value) && Number(value) >= least && Number(value) <= limit

function isMark(input: unknown): input is Mark {
  if (!Array.isArray(input) || input.length < 6 || input.length > 7) return false
  const values: readonly unknown[] = input
  const [x, y, width, height, radius, tone, art] = values
  return (
    isWhole(x, -20_000) &&
    isWhole(y, -20_000) &&
    isWhole(width, 1) &&
    isWhole(height, 1) &&
    isWhole(radius, 0) &&
    isWhole(tone, 0, tones.area) &&
    (art === undefined || isWhole(art, 0, 0xffffffff))
  )
}

/** Null for anything but a complete shape. */
export function readShape(input: unknown): Shape | null {
  if (typeof input !== 'object' || input === null) return null
  const { width, height, left, top, native, marks } = input as Partial<Record<keyof Shape, unknown>>
  if (!isWhole(width, 1) || !isWhole(height, 1) || !isWhole(left, 0) || !isWhole(top, 0))
    return null
  if (typeof native !== 'boolean') return null
  if (!Array.isArray(marks) || marks.length > most || !marks.every(isMark)) return null
  return { width, height, left, top, native, marks }
}

const clear = /^(?:transparent|rgba\(.*, 0\)|.* \/ 0\))$/

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>

const within = (box: Box, around: Box): Box => ({
  left: Math.max(box.left, around.left),
  top: Math.max(box.top, around.top),
  right: Math.min(box.right, around.right),
  bottom: Math.min(box.bottom, around.bottom),
})

/** Notes the shape of the part of the screen that is in the window. */
export function sketch(column: Element): Shape {
  const { innerWidth: width, innerHeight: height } = window
  const frame = column.getBoundingClientRect()
  const left = Math.max(0, Math.round(frame.left))
  const top = Math.max(0, Math.round(frame.top))
  const marks: Mark[] = []

  function add(box: Box, radius: number, tone: number, art?: number) {
    const [x, y] = [Math.round(box.left), Math.round(box.top)]
    const [w, h] = [Math.round(box.right) - x, Math.round(box.bottom) - y]
    if (w < 1 || h < 1 || marks.length === most) return
    const place = [x, y, w, h, Math.round(radius), tone] as const
    marks.push(art === undefined ? place : [...place, art])
  }

  function visit(element: Element, depth: number, around: Box) {
    if (element.matches('script, style, svg, dialog, [popover], [data-meridian-behind]')) return
    const box = element.getBoundingClientRect()
    if (box.width && box.height && (box.top >= height || box.bottom <= top)) return
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return
    // Words for screen readers only.
    if (style.clipPath === 'inset(50%)') return
    const radius = parseFloat(style.borderTopLeftRadius) || 0
    if (element instanceof HTMLCanvasElement || element instanceof HTMLImageElement) {
      const art = Number(element.dataset.meridianArt)
      // A blurred picture is only the light in the background.
      if (box.width >= 24 && box.height >= 24 && !style.filter.includes('blur'))
        add(within(box, around), radius, tones.picture, Number.isInteger(art) ? art : undefined)
      return
    }
    const filled = style.backgroundImage !== 'none' || !clear.test(style.backgroundColor)
    // The background of the whole page is part of the frame.
    const wide = box.width > (width - left) * 0.96
    const whole = wide && box.height > (height - top) * 0.8
    let inside = depth
    if (filled && !whole && style.display !== 'inline' && box.width >= 20 && box.height >= 14) {
      const area = wide && box.height > 120
      const tone = area ? tones.area : Math.min(depth, tones.deepest)
      add(within(box, around), Math.min(radius, box.height / 2), tone)
      if (!area) inside++
    }
    const inner = style.overflow === 'visible' ? around : within(box, around)
    for (const child of [...(element.shadowRoot?.childNodes ?? []), ...element.childNodes]) {
      if (child instanceof Element) visit(child, inside, inner)
      else if (child instanceof Text && child.data.trim()) {
        const words = document.createRange()
        words.selectNodeContents(child)
        for (const line of words.getClientRects()) {
          if (line.width < 6 || line.height < 6 || line.top >= height) continue
          // As high as the small letters, not as high as the whole line.
          const { left, right, height: full } = line
          const bar = { left, right, top: line.top + full * 0.24, bottom: line.top + full * 0.74 }
          add(within(bar, inner), 3, tones.text)
        }
      }
    }
  }
  visit(column, 0, { left, top: 0, right: width, bottom: Infinity })
  const native = !column.querySelector(':scope > :is([data-meridian-items], meridian-screen)')
  return { width, height, left, top, native, marks }
}

/** A plain screen, for a page that was not open in this window yet. */
export function plainShape(left: number, top: number): Shape {
  const { innerWidth: width, innerHeight: height } = window
  const edge = width < 980 ? 12 : 20
  const x = left + edge
  const room = width - x - edge
  const marks: Mark[] = [
    [x, top + 22, 120, 14, 3, tones.text],
    [x + room - 104, top + 14, 104, 32, 8, 0],
  ]
  const columns = Math.max(1, Math.min(4, Math.floor(room / 300)))
  const gap = 12
  const card = Math.floor((room - gap * (columns - 1)) / columns)
  for (let y = top + 66, row = 0; y < height; y += 132, row++)
    for (let column = 0; column < columns; column++) {
      const at = x + column * (card + gap)
      marks.push([at, y, card, 120, 8, 0])
      marks.push([
        at + 16,
        y + 20,
        Math.round(card * (0.52 - ((row + column) % 3) * 0.08)),
        10,
        3,
        4,
      ])
      marks.push([at + 16, y + 44, Math.round(card * 0.34), 8, 3, 4])
      marks.push([at + 16, y + 88, Math.round(card * (0.4 + ((row + column) % 2) * 0.1)), 8, 3, 4])
    }
  return { width, height, left, top, native: false, marks }
}

/** The parameters that name a page of the game's menus. Any other one could name a thing. */
const named = new Set(['action', 'entitytype', 'entity_type', 'view'])

/**
 * Shapes lie in the extension's session storage, which the game can't read and which ends with the
 * browser. The key names a page of the menus. A page about one ship or person has none.
 */
function keyOf({ pathname, searchParams }: URL): `session:shape:${string}` | null {
  const parts = Array.from(searchParams)
  if (!parts.every(([name, value]) => named.has(name.toLowerCase()) && /^\w{1,30}$/.test(value)))
    return null
  const folder = pathname.replace(/index\.php$/, '').toLowerCase()
  const page = parts.map(([name, value]) => `${name}=${value}`.toLowerCase()).toSorted()
  return `session:shape:${[folder, ...page].join('|')}`
}

export async function keepShape(address: URL, shape: Shape): Promise<void> {
  const key = keyOf(address)
  if (key) await storage.setItem<Shape>(key, shape)
}

/** The shape of a page, if it was noted in a window as wide as this one. */
export async function recallShape(address: URL): Promise<Shape | null> {
  const key = keyOf(address)
  const shape = key && readShape(await storage.getItem<unknown>(key))
  if (!shape) return null
  // Unlike innerWidth, a media query answers without a layout of the page. With zoom the width is
  // not a whole number.
  const same = `(${shape.width - 1}px < width < ${shape.width + 1}px)`
  return window.matchMedia(same).matches ? shape : null
}
