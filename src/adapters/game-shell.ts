import { includeStudies } from '../build-mode'
import type { Destination, Group } from '../features/shell/directory'
import { readTheme } from '../settings/model'
import { readStrip } from './game-strip'
import { safeDestination } from './navigation'

export interface GameFrame {
  grid: HTMLElement
  column: HTMLElement
  header: HTMLElement
  scenery: HTMLElement
  rail: HTMLElement
}

export type PageScope = 'verified' | 'fixtures'

function unique(root: ParentNode, selector: string) {
  const matches = root.querySelectorAll<HTMLElement>(selector)
  return matches.length === 1 ? matches[0] : undefined
}

/**
 * Finds the banner, the content column and the menu rail of the game. Null when one is missing,
 * doubled or hidden, or when the grid is inside a form.
 */
export function detectFrame(doc: Document): GameFrame | null {
  const grid = unique(doc, 'div.swc-grid.swc-content')
  if (!grid || grid.closest('form, [hidden], [inert]') || doc.querySelector('base[target]'))
    return null
  const header = unique(grid, ':scope > .swc_header.header_spacer_minwidth')
  const column = unique(grid, ':scope > div.swc-content-left')
  const rail = unique(grid, ':scope > div.swc-content-rightmenu')
  const scenery = header && unique(header, ':scope > div.header_header')
  if (
    !header ||
    !column ||
    !rail ||
    !unique(header, ':scope > .header_topmenu') ||
    !scenery ||
    !unique(header, ':scope > .header_alertcontainer') ||
    !unique(rail, ':scope > .menuswapper') ||
    !unique(rail, ':scope > .menucontentarea') ||
    [header, column, rail].some((part) => part.matches('[hidden], [inert]'))
  )
    return null
  return { grid, column, header, rail, scenery }
}

const iconClasses: Record<string, string> = {
  Credits: 'creditsIcon',
  Ships: 'shipsIcon',
  Vehicles: 'vehiclesIcon',
  Stations: 'stationsIcon',
  Cities: 'citiesIcon',
  Facilities: 'facilitiesIcon',
  Planets: 'planetsIcon',
  Items: 'itemsIcon',
  NPCs: 'npcIcon',
  Droids: 'droidsIcon',
  Creatures: 'creaturesIcon',
  'Raw Materials': 'rawmatIcon',
}

/**
 * The element that can carry Meridian's icon: a plain rail link or a known inventory icon. One with
 * extra elements, classes or a title is refused, because those can show game state.
 */
export function stationAnchor(el: HTMLAnchorElement, label: string) {
  if (el.matches('.rightmenuheader > ul.menu > li > a:only-child')) {
    return !el.classList.length &&
      !el.matches('[style], [title]') &&
      !el.querySelector(':scope > :not(svg[data-meridian-insignia])')
      ? el
      : null
  }
  const name = iconClasses[label]
  const item = el.closest('.inventory-item')
  if (!name || !item) return null
  const icon = unique(item, ':scope > a.inventoryIcon')
  return icon instanceof HTMLAnchorElement &&
    icon.href === el.href &&
    icon.classList.length === 2 &&
    icon.classList.contains(name) &&
    !icon.matches('[style], [title], [onclick]') &&
    !icon.textContent?.trim() &&
    !icon.querySelector(':scope > :not(svg[data-meridian-insignia])')
    ? icon
    : null
}

// These paths only confirm links that exist on the page. Never build a link from this list or copy
// parameters from the address bar.
const menus = [
  { group: 'Control', label: 'Room Travel', route: '/members/position/?action=Travel' },
  { group: 'Control', label: 'Ground Travel', route: '/members/position/?action=Travel' },
  { group: 'Control', label: 'Equipment', route: '/members/position/?action=Equipment' },
  { group: 'Control', label: 'Party', route: '/members/position/?action=Party' },
  // The game's menu says Ship Controls, while its address and the players say cockpit.
  { group: 'Control', label: 'Cockpit', route: '/members/cockpit/', native: 'Ship Controls' },
  { group: 'Control', label: 'NPC Control', route: '/members/npc/' },
  { group: 'Manage', label: 'Character', route: '/members/character/' },
  { group: 'Manage', label: 'Faction', route: '/members/faction/' },
  { group: 'Manage', label: 'Journal', route: '/members/journal/' },
  { group: 'Community', label: 'Members', route: '/members/' },
  { group: 'Community', label: 'Rules', route: '/rules/' },
  { group: 'Community', label: 'Community', route: '/community/' },
  { group: 'Community', label: 'Chat', route: '/community/chat/index.php' },
  { group: 'Community', label: 'Settings', route: '/members/actsettings/' },
] as const satisfies readonly { group: Group; label: string; route: string; native?: string }[]

/** Screens without a verified address. Their links exist only on the fictional pages. */
const studies = [['Manage', 'Production']] as const

/** Public pages, found by name because their addresses are not verified. */
const pages = ['News', 'Overview', 'Help', 'About'] as const

const categories = [
  'Ships',
  'Vehicles',
  'Items',
  'Droids',
  'Stations',
  'Facilities',
  'Cities',
  'Planets',
  'NPCs',
  'Creatures',
  'Raw Materials',
]

type NativeDestination = { element: HTMLAnchorElement; link: Destination }

/**
 * Finds the Manage and Control sections whose two or three plain links can stand side by side.
 * Their headings stay untouched, because the game may use them to fold a section.
 */
export function stationGroups(rail: HTMLElement) {
  const sections = rail.querySelectorAll<HTMLElement>(
    ':scope > .menucontentarea > .rightmenuheader',
  )
  const result = []
  for (const section of sections) {
    const heading = section.querySelector(':scope > .header:first-child')
    const title = heading?.textContent?.trim()
    if (title !== 'Manage' && title !== 'Control') continue
    const entries = Array.from(section.children).slice(1)
    if (entries.length < 2 || entries.length > 3) continue
    if (
      !entries.every(
        (entry) =>
          entry.matches('ul.menu') &&
          entry.querySelector(
            ':scope > li:only-child > a:only-child[data-meridian-route="' +
              title +
              '"] > svg[data-meridian-insignia]',
          ),
      )
    )
      continue
    result.push({ section, columns: entries.length })
  }
  return result
}

function visible(el: HTMLElement): boolean {
  if (
    el.closest(
      '[hidden], .hidden, .disabled, [inert], [aria-disabled="true" i], [aria-hidden="true" i]',
    )
  )
    return false
  // jsdom has no checkVisibility, so unit tests use the inline styles below.
  if (typeof el.checkVisibility === 'function')
    return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (node.style.display === 'none' || node.style.visibility === 'hidden') return false
  }
  return true
}

/**
 * The only link with this exact label. Refuses one that is hidden, runs a script or opens
 * elsewhere. `away` allows a hidden one.
 */
function labelled(links: HTMLAnchorElement[], label: string, away = false) {
  const matches = links.filter((el) => el.textContent?.trim() === label)
  const el = matches[0]
  if (
    !el ||
    matches.length !== 1 ||
    !safeDestination(el) ||
    el.matches('[target], [ping], [rel~="external"], [referrerpolicy], [role="button"]') ||
    el.closest('[onclick]') ||
    el.onclick ||
    !(away || visible(el)) ||
    el.href.includes('#') ||
    !el.getAttribute('href')?.trim()
  )
    return undefined
  return el
}

// The fictional pages keep the theme and the case in the query, so both are ignored there. On the
// game's pages the whole query has to match.
function fixtureRoute(search: string) {
  const params = new URLSearchParams(search)
  const themes = params.getAll('theme')
  if (themes.length === 1 && readTheme(themes[0])) params.delete('theme')
  params.delete('case')
  // The kind of goods in the fictional market
  params.delete('entity_type')
  return params.toString()
}

function isFixtureLink(el: HTMLAnchorElement, label: string, scope: PageScope, inventory: boolean) {
  if (!includeStudies || scope !== 'fixtures') return false
  const expected = new URLSearchParams(
    inventory ? { entityType: label.replaceAll(' ', '') } : { view: label },
  )
  return (
    el.pathname === el.ownerDocument.location.pathname &&
    fixtureRoute(el.search) === expected.toString()
  )
}

const folder = (path: string) => path.replace(/index\.php$/iu, '').toLowerCase()

/**
 * True when a link leads to the current page. `index.php`, sorting and paging make no difference,
 * but another owner's inventory (`InvType`) does.
 */
export function leadsHere(link: Pick<Location, 'pathname' | 'search'>, here: Location): boolean {
  if (folder(link.pathname) !== folder(here.pathname)) return false
  const wanted = new URLSearchParams(link.search)
  const given = new URLSearchParams(here.search)
  if (!wanted.size) return !given.size
  const owner = given.get('InvType')
  return (
    (owner === null || owner === '1') &&
    [...wanted].every(([name, value]) => given.get(name)?.toLowerCase() === value.toLowerCase())
  )
}

/** The tab of the open page, in the row of tabs that many pages have. Null unless exactly one fits. */
export function openTab({ column }: Pick<GameFrame, 'column'>): HTMLAnchorElement | null {
  const tabs = Array.from(
    column.querySelectorAll<HTMLAnchorElement>(':scope > .horizontal-menu a[href]'),
  ).filter((tab) => leadsHere(tab, tab.ownerDocument.location))
  return tabs.length === 1 ? (tabs[0] ?? null) : null
}

/**
 * Collects the game's own links for the rail and Navigate. Hidden, unverified and ambiguous links
 * are left out.
 */
export function readDestinations(frame: GameFrame, scope: PageScope, ownedItems: boolean) {
  const { header, rail } = frame
  const entries: NativeDestination[] = []
  function add(element: HTMLAnchorElement, group: Group, label: string) {
    const { href, pathname, search } = element
    const here = element.ownerDocument.location
    const current = ownedItems
      ? label === 'Items'
      : includeStudies && scope === 'fixtures'
        ? pathname === here.pathname && fixtureRoute(search) === fixtureRoute(here.search)
        : leadsHere(element, here) ||
          // Every kind of goods has an address of its own, and all of them count as the market.
          (label === 'Market' && folder(pathname) === folder(here.pathname))
    entries.push({ element, link: { label, group, href, current } })
  }

  const personal = unique(rail, '.menucontentarea #inventorypersonal')
  const selected = personal && unique(personal, '.invSelected')
  // The game shows either the personal or the faction inventory. The personal links are kept even
  // while the faction list hides them.
  const faction = unique(rail, '.menucontentarea #inventoryfaction')
  const away = !!personal && !visible(personal) && !!faction && visible(faction)
  if (personal && selected?.textContent?.trim() === 'Personal' && (away || visible(selected))) {
    // The first link names the category. The second may include a count or filter.
    const inventory = Array.from(
      personal.querySelectorAll<HTMLAnchorElement>(
        '.inventory-item > .inventory-data-area > div:first-child > a[href]',
      ),
    )
    for (const label of categories) {
      const el = labelled(inventory, label, away)
      if (!el) continue
      const item = el.closest('.inventory-item')
      const icon = item && unique(item, ':scope > a.inventoryIcon')
      if (!(icon instanceof HTMLAnchorElement) || icon.href !== el.href) continue
      if (
        (el.pathname === '/members/inventory2/' && /^\?entityType=\d{1,3}$/.test(el.search)) ||
        isFixtureLink(el, label, scope, true)
      )
        add(el, 'Personal inventory', label)
    }
    const credits = labelled(inventory, 'Credits', away)
    if (credits && credits.pathname === '/members/credits/' && !credits.search)
      add(credits, 'Manage', 'Credits')
    const trade = Array.from(
      personal.querySelectorAll<HTMLAnchorElement>('ul.menudark > li > a[href]'),
    )
    for (const [label, route] of [
      ['Market', '/members/market/'],
      ['Vendors', '/members/vendor/overview.php'],
    ] as const) {
      const el = labelled(trade, label, away)
      if (el && ((el.pathname === route && !el.search) || isFixtureLink(el, label, scope, false)))
        add(el, 'Manage', label)
    }
  }
  const top = Array.from(
    header.querySelectorAll<HTMLAnchorElement>(':scope > .header_topmenu > ul > li > a[href]'),
  )
  const local = Array.from(
    rail.querySelectorAll<HTMLAnchorElement>(
      ':scope > .menucontentarea > .rightmenuheader > ul.menu > li > a[href]',
    ),
  )
  for (const entry of menus) {
    const { group, label, route } = entry
    const el = labelled(
      group === 'Community' ? top : local,
      'native' in entry ? entry.native : label,
    )
    if (!el) continue
    const target = el.pathname + el.search
    if (
      (el.pathname === route.split('?')[0] && target.toLowerCase() === route.toLowerCase()) ||
      isFixtureLink(el, label, scope, false)
    )
      add(el, group, label)
  }
  // The game's menu doesn't have these. Only the menu bar of related pages links to them.
  const near = Array.from(
    frame.column.querySelectorAll<HTMLAnchorElement>('.cockpit_nav_bar a[href]'),
  )
  for (const [label, address] of [
    ['Travel Planner', '/members/cockpit/travel/directed.php'],
    ['Scanner', '/members/position/index.php?action=Scanner'],
  ] as const) {
    const el = near.find(
      (link) => link.pathname + link.search === address || isFixtureLink(link, label, scope, false),
    )
    if (el && safeDestination(el)) add(el, 'Control', label)
  }

  if (includeStudies && scope === 'fixtures')
    for (const [group, label] of studies) {
      const el = labelled(local, label)
      if (el && isFixtureLink(el, label, scope, false)) add(el, group, label)
    }

  // Search also offers the public pages and the icons of the top strip. A link with parameters can
  // trigger an action, so only known ones are offered.
  const taken = new Set(entries.map(({ link }) => link.label))
  const strip = unique(header, ':scope > .header_alertcontainer')
  const lamps = strip ? (readStrip(strip)?.signals ?? []) : []
  for (const { label, href } of lamps) {
    const el = Array.from(strip?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []).find(
      (link) => link.href === href,
    )
    if (!el || taken.has(label)) continue
    taken.add(label)
    add(el, 'Community', label)
  }
  for (const label of pages) {
    const el = labelled(top, label)
    if (!el || taken.has(label) || (el.search && !isFixtureLink(el, label, scope, false))) continue
    taken.add(label)
    add(el, 'Community', label)
  }

  // Two entries with the same address are ambiguous, so both are dropped.
  const seen = new Set<string>()
  const conflicts = new Set<string>()
  for (const { link } of entries) {
    if (seen.has(link.href)) conflicts.add(link.href)
    seen.add(link.href)
  }
  return entries.filter(({ link }) => !conflicts.has(link.href))
}

/** True when the menus show a page of the game. Each screen's adapter decides which page it is. */
export function acceptsFrame(frame: GameFrame, scope: PageScope, ownedItems: boolean) {
  const entries = readDestinations(frame, scope, ownedItems)
  return entries.length > 1 && entries.some(({ link }) => link.group !== 'Community')
}
