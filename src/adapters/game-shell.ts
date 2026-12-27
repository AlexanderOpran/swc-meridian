import { includeStudies } from '../build-mode'
import type { Destination, Group } from '../features/shell/directory'
import { isTheme } from '../settings/model'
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

/** Only simple text gets a decorative signal. Native badges and counts keep their space. */
export function alertSignals(container: Element) {
  return Array.from(container.querySelectorAll<HTMLAnchorElement>(':scope > a[href]')).flatMap(
    (element) => {
      if (element.children.length) return []
      const label = element.textContent.trim()
      return label === 'Messages' || label === 'Events' || label === 'Reports'
        ? [{ element, name: label.toLowerCase() }]
        : []
    },
  )
}

/** The frame is independent of the screen adapter. Never bind a nested copy. */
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

// Collapse only the exact empty background stack observed on the game screen.
// Text, interactive attributes, artwork nodes or a late insertion keep it intact.
export function decorationOnly(scenery: HTMLElement): boolean {
  const layers = Array.from(scenery.children)
  return (
    layers.length === 3 &&
    !scenery.textContent?.trim() &&
    layers.every((layer) => layer instanceof HTMLDivElement && !layer.children.length) &&
    [scenery, ...layers].every(
      (layer) =>
        layer instanceof HTMLElement &&
        !layer.onclick &&
        Array.from(layer.attributes).every(
          ({ name, value }) =>
            ['id', 'class', 'data-meridian-scenery'].includes(name) ||
            (layer === layers[0] && name === 'align' && value === 'center'),
        ),
    )
  )
}

const iconClasses: Record<string, string> = {
  Credits: 'creditsIcon',
  Ships: 'shipsIcon',
  Vehicles: 'vehiclesIcon',
  Stations: 'stationsIcon',
  Facilities: 'facilitiesIcon',
  Items: 'itemsIcon',
  NPCs: 'npcIcon',
  Droids: 'droidsIcon',
  Creatures: 'creaturesIcon',
  'Raw Materials': 'rawmatIcon',
}

/** Only the five plain rail links and known inventory sprites take a mark.
 * Extra elements, classes or a title can carry game state. */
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

// These paths constrain anchors found on this page. Never synthesize a route
// from this list or carry action parameters over from the address bar.
const menus = [
  ['Control', 'Room Travel', '/members/position/?action=Travel'],
  ['Control', 'Equipment', '/members/position/?action=Equipment'],
  ['Control', 'Party', '/members/position/?action=Party'],
  ['Manage', 'Character', '/members/character/'],
  ['Manage', 'Faction', '/members/faction/'],
  ['Community', 'Members', '/members/'],
  ['Community', 'Rules', '/rules/'],
  ['Community', 'Community', '/community/'],
  ['Community', 'Chat', '/community/chat/index.php'],
] as const

const categories = [
  'Ships',
  'Vehicles',
  'Items',
  'Droids',
  'Stations',
  'Facilities',
  'NPCs',
  'Creatures',
  'Raw Materials',
]

type NativeDestination = { element: HTMLAnchorElement; link: Destination }

/** Multi-column stations only fit the unadorned travel and management links.
 * A heading may be a disclosure. Never replace or suppress its behavior. */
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
  if (typeof el.checkVisibility === 'function')
    return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (node.style.display === 'none' || node.style.visibility === 'hidden') return false
  }
  return true
}

function labelled(links: HTMLAnchorElement[], label: string) {
  const matches = links.filter((el) => el.textContent?.trim() === label)
  const el = matches[0]
  if (
    !el ||
    matches.length !== 1 ||
    !safeDestination(el) ||
    el.matches('[target], [ping], [rel~="external"], [referrerpolicy], [role="button"]') ||
    el.closest('[onclick]') ||
    el.onclick ||
    !visible(el) ||
    el.href.includes('#') ||
    !el.getAttribute('href')?.trim()
  )
    return undefined
  return el
}

// A local preview can carry the palette across its fictional destinations.
// In the game the exact query remains part of the link's identity.
function fixtureRoute(search: string) {
  const params = new URLSearchParams(search)
  const themes = params.getAll('theme')
  if (themes.length === 1 && isTheme(themes[0])) params.delete('theme')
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

export function readDestinations(frame: GameFrame, scope: PageScope, ownedItems: boolean) {
  const { header, rail } = frame
  const entries: NativeDestination[] = []
  function add(element: HTMLAnchorElement, group: Group, label: string) {
    const { href, pathname, search } = element
    const here = element.ownerDocument.location
    const current = ownedItems
      ? label === 'Items'
      : pathname === here.pathname &&
        (search === here.search ||
          (includeStudies &&
            scope === 'fixtures' &&
            fixtureRoute(search) === fixtureRoute(here.search)))
    entries.push({ element, link: { label, group, href, current } })
  }

  const personal = unique(rail, '.menucontentarea #inventorypersonal')
  const selected = personal && unique(personal, '.invSelected')
  if (personal && selected?.textContent?.trim() === 'Personal' && visible(selected)) {
    // The first link names the category. The second may include a count or filter.
    const inventory = Array.from(
      personal.querySelectorAll<HTMLAnchorElement>(
        '.inventory-item > .inventory-data-area > div:first-child > a[href]',
      ),
    )
    for (const label of categories) {
      const el = labelled(inventory, label)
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
    const credits = labelled(inventory, 'Credits')
    if (credits && credits.pathname === '/members/credits/' && !credits.search)
      add(credits, 'Manage', 'Credits')
    const market = labelled(
      Array.from(
        personal.querySelectorAll<HTMLAnchorElement>(':scope > ul.menudark > li > a[href]'),
      ),
      'Market',
    )
    if (market && market.pathname === '/members/market/' && !market.search)
      add(market, 'Manage', 'Market')
  }
  const top = Array.from(
    header.querySelectorAll<HTMLAnchorElement>(':scope > .header_topmenu > ul > li > a[href]'),
  )
  const local = Array.from(
    rail.querySelectorAll<HTMLAnchorElement>(
      ':scope > .menucontentarea > .rightmenuheader > ul.menu > li > a[href]',
    ),
  )
  for (const [group, label, route] of menus) {
    const el = labelled(group === 'Community' ? top : local, label)
    if (!el) continue
    const target = el.pathname + el.search
    if (
      (el.pathname === route.split('?')[0] && target.toLowerCase() === route.toLowerCase()) ||
      isFixtureLink(el, label, scope, false)
    )
      add(el, group, label)
  }

  // Reject both halves of a conflict rather than picking a misleading label.
  const seen = new Set<string>()
  const conflicts = new Set<string>()
  for (const { link } of entries) {
    if (seen.has(link.href)) conflicts.add(link.href)
    seen.add(link.href)
  }
  return entries.filter(({ link }) => !conflicts.has(link.href))
}

export function acceptsFrame(frame: GameFrame, scope: PageScope, ownedItems: boolean) {
  const entries = readDestinations(frame, scope, ownedItems)
  if (entries.length < 2 || !entries.some(({ link }) => link.group !== 'Community')) return false
  if (ownedItems) return true
  const current = entries.find(({ link }) => link.current)?.link
  if (!current || current.label === 'Items') return false
  // On inventory pages with an unrecognized form, require consistent ownership
  // evidence before styling even the surrounding navigation.
  if (frame.column.querySelector('.inventory, #inventory-form')) {
    if (current.group !== 'Personal inventory') return false
    const tabs = frame.column.querySelectorAll(
      '#inventory-form > .inventory_header > .inventory_middle > span > span.active > a',
    )
    return (
      tabs.length === 2 &&
      Array.from(tabs).every(
        (tab) => tab.textContent?.trim().replace(/^\[|\]$/g, '') === 'My Owned ' + current.label,
      )
    )
  }
  return true
}
