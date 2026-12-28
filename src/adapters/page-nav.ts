import { controlOf, wordsOf } from './controls'
import { safeDestination } from './navigation'

/** One entry of a page's own menu. It either leads to a page or presses the game's control. */
export interface PageLink {
  readonly label: string
  /** What the game says about it on hover. */
  readonly note: string
  readonly href: string
  readonly press: (() => void) | null
  readonly current: boolean
}

export interface PageMenu {
  readonly label: string
  readonly links: readonly PageLink[]
}

// The rail and Navigate lead to these from everywhere. A second set of keys would only be in the way.
const everywhere = new Set(['room travel', 'equipment', 'party', 'ship controls'])

const clean = (text: string) => text.replace(/[▼▾◂▸]/gu, '').trim()

function labelOf(element: Element): string {
  const key = element.matches('input') ? element : element.querySelector('input[type="button"]')
  return clean(key?.getAttribute('value') ?? wordsOf(element))
}

export function pageLink(element: HTMLAnchorElement, label = labelOf(element)): PageLink | null {
  if (!label) return null
  const note = element.title.trim()
  if (element.hasAttribute('href')) {
    if (!safeDestination(element)) return null
    const { pathname, search } = element.ownerDocument.location
    const same = (path: string) => path.replace(/index\.php$/iu, '')
    return {
      label,
      note,
      href: element.href,
      press: null,
      current: same(element.pathname) === same(pathname) && element.search === search,
    }
  }
  // The game folds its menus away until a pointer is over them, so a hidden entry still works.
  return { label, note, href: '', press: () => element.click(), current: false }
}

/** The row of menus above Equipment, Room Travel, Party and every page of the cockpit. */
export function readPageNav(root: Element): PageMenu[] {
  const bar = root.querySelector('.cockpit_nav_bar')
  if (!bar) return []
  return Array.from(bar.children).flatMap((part) => {
    const fold = part.querySelector(':scope > .expandhidden')
    const links = Array.from((fold ?? part).querySelectorAll<HTMLAnchorElement>('a'), (link) =>
      pageLink(link),
    ).filter((link) => link !== null && !everywhere.has(link.label.toLowerCase()))
    const entries = links.filter((link) => link !== null)
    if (!entries.length) return []
    const key = fold ? part.querySelector(':scope > div:not(.expandhidden) input') : null
    return [{ label: key ? labelOf(key) : (entries[0]?.label ?? ''), links: entries }]
  })
}

/** A plain row of links, such as the one above the market or the events. */
export function readLinkRow(links: Iterable<HTMLAnchorElement>): PageMenu[] {
  return Array.from(links).flatMap((link) => {
    const entry = controlOf(link) && pageLink(link)
    return entry ? [{ label: entry.label, links: [entry] }] : []
  })
}
