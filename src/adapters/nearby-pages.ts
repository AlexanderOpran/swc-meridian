import type { Destination } from '../features/shell/directory'
import { leadsHere } from './game-shell'
import { safeDestination } from './navigation'

/** Screens of Meridian that the game's main menu leaves out. */
const extra = new Set(['Weapons Targeting', 'Weapons Overview'])

/** The game draws most of these links around a picture button, so the name is in its value. */
function nameOf(link: HTMLAnchorElement): string {
  const button = link.querySelector<HTMLInputElement>('input[type="button"]')
  return (button?.value ?? link.textContent ?? '').trim()
}

/**
 * Adds pages from the row of menus above Room Travel, the cockpit and their relatives: the weapons
 * pages, and the page the player is on. Without them the bar could not name that page.
 */
export function withNearbyPages(links: readonly Destination[], page: Document): Destination[] {
  const known = new Set(links.map(({ label }) => label))
  let located = links.some(({ current }) => current)
  const nearby = Array.from(
    page.querySelectorAll<HTMLAnchorElement>('.cockpit_nav_bar a[href]'),
  ).flatMap((element): Destination[] => {
    const label = nameOf(element)
    if (!label || known.has(label) || !safeDestination(element)) return []
    const current = !located && leadsHere(element, page.location)
    if (!current && !extra.has(label)) return []
    known.add(label)
    located ||= current
    return [{ group: 'Control', label, href: element.href, current }]
  })
  return [...links, ...nearby]
}

/** The name of a page that no menu leads to, from a title such as “::Name - Star Wars Combine::”. */
export function pageName(title: string): string {
  return /^:*\s*(.+?)\s+-\s+Star Wars Combine\s*:*$/u.exec(title)?.[1] ?? ''
}
