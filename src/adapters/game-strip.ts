import { safeDestination } from './navigation'
import { wordsOf } from './controls'

/** One icon of the game's top strip: messages, events or news. */
export interface Signal {
  readonly label: string
  readonly href: string
  /** True when the game reports something new. */
  readonly lit: boolean
  /** The tooltip of the icon, such as “No New Messages”. */
  readonly note: string
}

export interface Clock {
  readonly year: string
  readonly day: string
  /** Hours and minutes, without the seconds. */
  readonly time: string
}

export interface Route {
  readonly label: string
  readonly href: string
}

export interface GameStrip {
  readonly signals: readonly Signal[]
  readonly clock: Clock | null
  readonly player: string
  readonly online: Route | null
  readonly logout: string
}

/** Labels by the tooltip of an icon, without its leading “No New”. */
const names: Readonly<Record<string, string>> = {
  messages: 'Messages',
  'general events': 'Events',
  'inventory events': 'Inventory Events',
  'combat events': 'Combat Events',
  'journal events': 'Journal',
  'sim news': 'Sim News',
  'gns posts': 'GNS',
}
// The player's own messages and events come first, then the news.
const order = Object.values(names)

const nothing = /^no\s+(?:new|unread)\s+/iu

function readSignal(cell: Element): Signal | null {
  const link = cell.querySelector<HTMLAnchorElement>(':scope > a[href]')
  const icon = link?.querySelector('img')
  if (!link || !icon || !safeDestination(link)) return null
  const note = (icon.title || icon.alt).trim()
  if (!note) return null
  const subject = note
    .replace(nothing, '')
    .replace(/^\d[\d,]*\s+/u, '')
    .replace(/^(?:new|unread)\s+/iu, '')
  // The game writes “1 New Message” in the singular, and the label stays the same.
  const known = Object.keys(names).find((name) =>
    [name, name.replace(/s$/u, '')].includes(subject.toLowerCase()),
  )
  return {
    label: known ? (names[known] ?? subject) : subject,
    href: link.href,
    lit: !nothing.test(note),
    note,
  }
}

function readClock(root: Element): Clock | null {
  const [year, day, hour, minute] = ['year', 'day', 'hour', 'minute'].map((part) =>
    wordsOf(root.querySelector('#clock' + part)),
  )
  return year && day && hour && minute ? { year, day, time: `${hour}:${minute}` } : null
}

/**
 * Reads the strip with the clock, the icons and the player's name. Null when it has an unknown
 * part, and then the original strip stays on the page.
 */
export function readStrip(strip: Element): GameStrip | null {
  const known =
    '.header_alertbarcounter, .header_alertbarlogout, .header_alertbarevents, script, style'
  if (Array.from(strip.children).some((part) => !part.matches(known))) return null
  const cells = Array.from(strip.querySelectorAll('.header_alertbarevents .notifier'))
  const signals = cells.map(readSignal)
  if (!cells.length || !signals.every((signal) => signal !== null)) return null
  const logout = strip.querySelector<HTMLAnchorElement>('.header_alertbarlogout > a[href]')
  const player = wordsOf(strip.querySelector('#alertbarhandle'))
  if (!logout || !player || !safeDestination(logout)) return null
  const online = strip.querySelector<HTMLAnchorElement>('#counter > a[href]')
  const rank = ({ label }: Signal) => (order.includes(label) ? order.indexOf(label) : order.length)
  return {
    signals: signals.sort((a, b) => rank(a) - rank(b)),
    clock: readClock(strip),
    player,
    online:
      online && safeDestination(online) ? { label: wordsOf(online), href: online.href } : null,
    logout: logout.href,
  }
}

/** Attributes that make the masthead interactive. With one of them it stays as it is. */
export const mastheadControls = ['tabindex', 'onclick', 'contenteditable', 'role'] as const

/**
 * Reads the picture at the top of the page and the banner that some pages have in it. Null when it
 * holds anything else, and then it stays in view.
 */
export function readMasthead(scenery: Element): { banner: HTMLElement | null } | null {
  if (mastheadControls.some((name) => scenery.hasAttribute(name))) return null
  const banners = scenery.querySelectorAll<HTMLElement>(':scope > #swcads')
  const known = Array.from(scenery.children).every((layer) =>
    layer.matches('#swcads, #headerleft:empty, #headerright:empty, div:not([id], [class]):empty'),
  )
  if (!known || banners.length > 1 || wordsOf(scenery)) return null
  const banner = banners[0]?.querySelector('a, img') ? (banners[0] ?? null) : null
  return { banner }
}
