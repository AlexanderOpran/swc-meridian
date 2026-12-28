/** Readers for the parts that the game repeats on many of its pages. */
import { concealed, wordsOf } from './controls'

/** A colored bar, such as hull or armour. The numbers come from the game, never from its color. */
export interface Meter {
  readonly value: number
  readonly max: number
  /** From 0 to 100. */
  readonly percent: number
  /** What the bar itself says, such as “250 / 250” or “Next in 900 XP”. */
  readonly text: string
  /** The longer words of its tooltip. */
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

/** The lines that a break separates. A meter, a field and a hidden part are not lines. */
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

/** “Owner: Aster Vale” is a label and what it says. A line without one keeps an empty label. */
export function factOf(line: string): Fact {
  const [, label = '', value = ''] = /^(\p{L}[\p{L} /-]{0,28}?)\s*:\s*(.*)$/u.exec(line) ?? []
  return label ? { label, value } : { label: '', value: line }
}

/** The game writes “None” and “...” where nothing is set. Neither is worth a line. */
export function isBlank(value: string): boolean {
  return /^(?:none|n\/a|-|\.{2,}|…)?$/iu.test(value.trim())
}

export interface Whereabouts {
  /** Who carries it. Empty when nobody does. */
  readonly carrier: string
  /** The craft or building it is inside, by name. The type stands in front of it on the page. */
  readonly inside: string
  readonly insideType: string
  readonly room: string
  /** From the nearest named place outward, such as planet, system and sector. */
  readonly places: readonly Fact[]
  /** Lines of another shape, exactly as the game wrote them. */
  readonly rest: readonly string[]
}

const worlds = ['surface', 'ground', 'atmosphere', 'orbit', 'planet', 'system', 'sector']

/**
 * The game's location block: who carries a thing, what it is aboard, and where that is. The name of
 * a craft is emphasized there, so the emphasized part is taken as the name.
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
