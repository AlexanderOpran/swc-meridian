export const screens = [
  'items',
  'vehicles',
  'equipment',
  'party',
  'travel',
  'character',
  'position',
] as const
export const flags = [
  'personalInventory',
  'menuContent',
  'topMenu',
  'masthead',
  'alerts',
  'table',
  'form',
  'list',
  'grid',
  'meridianShell',
  'meridianItems',
  'Control',
  'Manage',
  'Information',
  'Inventory',
  'Actions',
] as const
export const regions = ['viewport', 'shell', 'header', 'main', 'rightRail'] as const

type Screen = (typeof screens)[number]
export type Survey = Record<(typeof flags)[number], boolean> &
  Record<(typeof regions)[number], { width: number; overflow: boolean }>

// Serialized for one read-only evaluation. No external bindings, page strings or link targets
// may cross this boundary. Only inspect the fixed structural labels needed to identify the view.
export function surveyScreen(screen: Screen, revision: string): Survey | null {
  const root = document.documentElement
  if (
    window.top !== window ||
    window.length !== 0 ||
    location.origin !== 'https://www.swcombine.com' ||
    location.href !== location.origin + location.pathname + location.search ||
    root.dataset.meridianReview !== '1' ||
    !revision ||
    root.dataset.meridianBuild !== revision ||
    document.querySelector(
      'iframe, frame, frameset, input[type="password" i], ' +
        'form[action*="login" i], form[action*="signin" i], form[action*="sign-in" i], ' +
        'dialog[open], [aria-modal="true" i], [role="dialog" i], [role="alertdialog" i]',
    )
  )
    return null

  const { pathname, search } = location
  switch (screen) {
    case 'items':
    case 'vehicles':
      if (
        pathname !== '/members/inventory2/' ||
        !((screen === 'items' && !search) || /^\?entityType=\d{1,10}$/.test(search))
      )
        return null
      break
    case 'character':
    case 'position':
      if (pathname !== `/members/${screen}/` || search) return null
      break
    case 'equipment':
    case 'party':
    case 'travel':
      if (pathname !== '/members/position/' || search.toLowerCase() !== `?action=${screen}`)
        return null
      break
    default:
      return null
  }

  function one(selector: string, scope: ParentNode = document) {
    const matches = scope.querySelectorAll(selector)
    return matches.length === 1 ? matches.item(0) : null
  }
  const shell = one('.swc-grid.swc-content')
  const header = one('.swc_header.header_spacer_minwidth')
  const main = one('.swc-content-left')
  const rightRail = one('.swc-content-rightmenu')
  if (
    !shell ||
    header?.parentElement !== shell ||
    main?.parentElement !== shell ||
    rightRail?.parentElement !== shell
  )
    return null

  const personal = one('#inventorypersonal', rightRail)
  if (screen === 'items' || screen === 'vehicles') {
    const form = one('div.inventory > form#inventory-form')
    if (!form || !main.contains(form)) return null
    const tabs = form.querySelectorAll(':scope > .inventory_header')
    if (tabs.length !== 2) return null
    const title = screen === 'items' ? 'My Owned Items' : 'My Owned Vehicles'
    for (const tab of tabs) {
      const active = one(':scope > .inventory_middle > span > span.active > a', tab)
      const label = active?.textContent?.trim().replace(/\s+/gu, ' ')
      if (label !== title && label !== `[${title}]`) return null
    }
  }
  if (screen === 'vehicles') {
    if (!personal || one('.invSelected', personal)?.textContent?.trim() !== 'Personal') return null
    const links = personal.querySelectorAll<HTMLAnchorElement>(
      '.inventory-item > .inventory-data-area > div:first-child > a[href]',
    )
    const matches = Array.from(links).filter((link) => link.textContent?.trim() === 'Vehicles')
    const link = matches[0]
    if (
      matches.length !== 1 ||
      !link ||
      link.href !== location.href ||
      link.closest('[hidden], .hidden, [aria-disabled="true"]') ||
      link.matches('[target], [onclick], [download]')
    )
      return null
  }

  const headings = rightRail.querySelectorAll('.rightmenuheader > .header')
  const sections = new Set(Array.from(headings, (heading) => heading.textContent?.trim()))
  function measure(element: Element) {
    const width = element.clientWidth
    return { width: Math.min(16384, Math.max(0, width)), overflow: element.scrollWidth > width }
  }
  return {
    personalInventory: !!personal,
    menuContent: !!rightRail.querySelector('.menucontentarea, #menucontentarea'),
    topMenu: !!header.querySelector('.header_topmenu'),
    masthead: !!header.querySelector('.header_header'),
    alerts: !!header.querySelector('.header_alertcontainer'),
    table: !!main.querySelector('table'),
    form: !!main.querySelector('form'),
    list: !!main.querySelector('ol, ul, dl, [role="list"]'),
    grid: !!main.querySelector('.swc-grid, .grid, [role="grid"]'),
    meridianShell: shell.hasAttribute('data-meridian-shell'),
    meridianItems: !!main.querySelector('[data-meridian-items]'),
    Control: sections.has('Control'),
    Manage: sections.has('Manage'),
    Information: sections.has('Information'),
    Inventory: sections.has('Inventory'),
    Actions: sections.has('Actions'),
    viewport: measure(root),
    shell: measure(shell),
    header: measure(header),
    main: measure(main),
    rightRail: measure(rightRail),
  }
}
