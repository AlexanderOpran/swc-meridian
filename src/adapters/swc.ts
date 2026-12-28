/** Readers for markup that many of the game's pages share: meters, text, facts and locations. */
import { concealed, wordsOf } from './controls'

/** A colored bar, such as hull or armour. Its numbers come from the attributes of the bar. */
export interface Meter {
  readonly value: number
  readonly max: number
  /** From 0 to 100. */
  readonly percent: number
  /** The text on the bar, such as “250 / 250” or “Next in 900 XP”. */
  readonly text: string
  /** The tooltip, or the text on the bar when it has none. */
  readonly note: string
}

const number = (text: string | null) => (text?.trim() ? Number(text.replaceAll(',', '')) : NaN)

/** Reads a `coloured-status-bar3`, or the first one inside the element. */
export function readMeter(root: Element | null | undefined): Meter | null {
  const bar = root?.matches('coloured-status-bar3')
    ? root
    : root?.querySelector('coloured-status-bar3')
  if (!bar) return null
  const value = number(bar.getAttribute('value'))
  const max = number(bar.getAttribute('value-max'))
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return null
  const text = wordsOf(bar) || bar.getAttribute('title')?.trim() || ''
  return {
    value,
    max,
    percent: Math.min(100, Math.max(0, (value / max) * 100)),
    text,
    note: bar.getAttribute('tooltip')?.trim() || bar.getAttribute('title')?.trim() || text,
  }
}

const silent =
  'script, style, template, noscript, input, select, textarea, button, [contenteditable], [hidden], .hidden, [aria-hidden="true" i], [role="tooltip"], [data-meridian-owned], coloured-status-bar3'

/** Splits text at breaks and block elements. Meters, form fields and hidden parts are skipped. */
export function linesOf(root: Element | null | undefined): string[] {
  const lines: string[] = []
  let line = ''
  const flush = () => {
    const text = line.trim().replace(/\s+/gu, ' ')
    if (text) lines.push(text)
    line = ''
  }
  const visit = (element: Element) => {
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) line += child.textContent ?? ''
      else if (child instanceof Element && !child.matches(silent)) {
        if (child.tagName === 'BR') flush()
        else if (child.matches('div, p, li, tr, h1, h2, h3, h4')) {
          flush()
          visit(child)
          flush()
        } else visit(child)
      }
    }
  }
  if (root && !concealed(root)) visit(root)
  flush()
  return lines
}

export interface Fact {
  readonly label: string
  readonly value: string
}

/** Splits “Owner: Aster Vale” into label and value. A line without a label keeps an empty one. */
export function factOf(line: string): Fact {
  const [, label = '', value = ''] = /^(\p{L}[\p{L} /-]{0,28}?)\s*:\s*(.*)$/u.exec(line) ?? []
  return label ? { label, value } : { label: '', value: line }
}

/** True for “None”, “...” and the other fillers that the game writes where nothing is set. */
export function isBlank(value: string): boolean {
  return /^(?:none|n\/a|-|\.{2,}|…)?$/iu.test(value.trim())
}

export interface Whereabouts {
  /** Who carries it. Empty when nobody does. */
  readonly carrier: string
  /** Name of the craft or building it is inside. The page puts the type in front of the name. */
  readonly inside: string
  readonly insideType: string
  readonly room: string
  /** From the nearest named place outward, such as planet, system and sector. */
  readonly places: readonly Fact[]
  /** Lines that fit none of the fields above, unchanged. */
  readonly rest: readonly string[]
}

const worlds = ['surface', 'ground', 'atmosphere', 'orbit', 'planet', 'system', 'sector']

/**
 * Reads the game's location block: who carries a thing, what it is aboard and where that is. The
 * page puts the name of a craft in `<em>`, which separates it from the type.
 */
export function readWhereabouts(cell: Element | null | undefined): Whereabouts {
  const names = Array.from(cell?.querySelectorAll('em') ?? [], (name) => wordsOf(name))
  let carrier = ''
  let inside = ''
  let insideType = ''
  let room = ''
  const places: Fact[] = []
  const rest: string[] = []
  for (const line of linesOf(cell)) {
    const { label, value } = factOf(line)
    const key = label.toLowerCase()
    // Drop the game id behind a name, such as “(#12345)”.
    const plain = value.replace(/\s*\(#\d+\)\s*$/u, '')
    if (/^(?:carried|held|worn|equipped) by$/u.test(key)) carrier ||= plain
    else if (/^(?:passenger|docked|stored|inside|aboard|onboard|in|cargo|located)\b/u.test(key)) {
      const name = names.find((entry) => entry && plain.endsWith(entry))
      inside ||= name ?? plain
      insideType ||= name ? plain.slice(0, -name.length).trim() : ''
    } else if (key === 'room') room ||= value
    else if (worlds.includes(key)) places.push({ label, value })
    else rest.push(line)
  }
  places.sort(
    (a, b) => worlds.indexOf(a.label.toLowerCase()) - worlds.indexOf(b.label.toLowerCase()),
  )
  return { carrier, inside, insideType, room, places, rest }
}
