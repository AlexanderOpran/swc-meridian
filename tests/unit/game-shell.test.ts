import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { acceptsFrame, detectFrame, openTab, readDestinations } from '../../src/adapters/game-shell'
import { directory, quickLinks } from '../../src/features/shell/directory'
import { Changes } from '../../src/integration/dom'
import { enhanceFrame } from '../../src/integration/shell'

const inventory = '/members/inventory2/'
const equipment = '/members/position/?action=Equipment'

function category(label: string, value: number) {
  const route = inventory + '?entityType=' + value
  return `<div class="inventory-item">
    <a class="inventoryIcon" href="${route}"></a>
    <div class="inventory-data-area">
      <div><a href="${route}">${label}</a></div>
      <div><a href="${route}&filter=assigned">Private count</a></div>
    </div>
  </div>`
}

const fixture = `<div class="swc-grid swc-content">
  <div class="swc_header header_spacer_minwidth">
    <div class="header_topmenu"><ul><li><a href="/rules/">Rules</a></li></ul></div>
    <div class="header_header">Private name</div>
    <div class="header_alertcontainer"><a href="/private">Private message</a></div>
  </div>
  <div class="swc-content-left"><form><input value="Private input"></form></div>
  <div class="swc-content-rightmenu">
    <ul class="menuswapper"></ul>
    <div class="menucontentarea">
      <div class="rightmenuheader">
        <div class="header">Control</div>
        <ul class="menu">
          <li><a href="${equipment}">Equipment</a></li>
          <li><a href="/members/position/?action=Party">Party</a></li>
          <li><a href="/members/position/?action=Travel">Room Travel</a></li>
          <li><a href="/members/faction/">Faction</a></li>
          <li><a href="/logout/">Logout</a></li>
        </ul>
      </div>
      <div id="inventorypersonal"><div class="invSelected">Personal</div>
        ${category('Ships', 21)}${category('Items', 92)}
        ${category('Vehicles', 17)}${category('Droids', 80)}
        ${category('Raw Materials', 9)}
        <ul class="menudark"><li><a href="/members/market/">Market</a></li></ul>
      </div>
    </div>
  </div>
</div>`

function frame() {
  const found = detectFrame(document)
  if (!found) throw new Error('Expected the fictional game frame')
  return found
}

function routes(ownedItems = false) {
  return readDestinations(frame(), 'verified', ownedItems).map(({ link }) => link)
}

function find(selector: string) {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) throw new Error('Missing fixture ' + selector)
  return el
}

beforeEach(() => {
  history.replaceState(null, '', equipment)
  document.body.innerHTML = fixture
})

afterEach(() => {
  history.replaceState(null, '', '/')
  document.body.replaceChildren()
})

describe('separate shell and activity evidence', () => {
  it('uses only original destinations and preserves the exact action case', () => {
    expect(acceptsFrame(frame(), 'verified', false)).toBe(true)
    const links = routes()
    expect(links.filter((entry) => entry.current)).toEqual([
      { group: 'Control', label: 'Equipment', href: location.origin + equipment, current: true },
    ])
    expect(quickLinks(links).map((link) => link.label)).toEqual([
      'Equipment',
      'Party',
      'Items',
      'Room Travel',
    ])
    expect(JSON.stringify(links)).not.toMatch(/private|logout|assigned/i)
    expect(directory(links, 'position equip')[0]?.matches).toHaveLength(1)
    expect(directory(links, 'position ships')).toHaveLength(0)
    expect(directory(links, 'inv  raw')).toHaveLength(1)
  })

  it('promotes a secondary destination into quick access', () => {
    history.replaceState(null, '', inventory + '?entityType=9#native')
    expect(quickLinks(routes()).map((link) => link.label)).toEqual([
      'Items',
      'Ships',
      'Vehicles',
      'Raw Materials',
    ])
    expect(
      routes(true)
        .filter((link) => link.current)
        .map((link) => link.label),
    ).toEqual(['Items'])
  })

  it.each([
    '.swc-grid',
    '.swc-content-left',
    '.header_alertcontainer',
    '.menuswapper',
    '.menucontentarea',
  ])('rejects a second %s', (selector) => {
    const part = find(selector)
    part.after(part.cloneNode(true))
    expect(detectFrame(document)).toBeNull()
  })

  it.each(['/members/market/', '/members/market/index.php?entity_type=12'])(
    'knows %s as the market',
    (address) => {
      history.replaceState(null, '', address)
      expect(
        routes()
          .filter((link) => link.current)
          .map((link) => link.label),
      ).toEqual(['Market'])
    },
  )

  it('follows the player outside, where the menu names the same address otherwise', () => {
    const walk = [...document.querySelectorAll('.menu a')].find(
      (link) => link.textContent === 'Room Travel',
    )
    if (!walk) throw new Error('Expected the way to walk')
    walk.textContent = 'Ground Travel'
    find('.swc-content-left').innerHTML = `<div class="cockpit_nav_bar">
      <a href="/members/position/index.php?action=Scanner"><input type="button" value="Scanner"></a>
      <a href="/members/position/index.php?action=Attack"><input type="button" value="Attack"></a>
    </div>`
    history.replaceState(null, '', '/members/position/?action=Travel')
    const links = routes()
    expect(links.filter(({ current }) => current).map(({ label }) => label)).toEqual([
      'Ground Travel',
    ])
    expect(quickLinks(links).map(({ label }) => label)).toContain('Ground Travel')
    expect(links.map(({ label }) => label)).toContain('Scanner')
    expect(links.map(({ label }) => label)).not.toContain('Room Travel')
    // A link that performs an action is never offered as a destination.
    expect(JSON.stringify(links)).not.toContain('Attack')
  })

  it('keeps the navigation on a page of the game that it does not know', () => {
    history.replaceState(null, '', '/members/unknown/')
    expect(acceptsFrame(frame(), 'verified', false)).toBe(true)
    expect(routes().some(({ current }) => current)).toBe(false)
    // Without the menus of a signed-in player there are no links to use.
    find('.menucontentarea').replaceChildren()
    expect(acceptsFrame(frame(), 'verified', false)).toBe(false)
  })

  it.each([
    '/members/position/?action=Equip',
    '/members/position/?action=Equipment&extra=1',
    '/members/position/?action=Equipment#more',
    '/members/position/?view=Equipment',
    '/members/character/',
    'https://other.invalid/members/position/?action=Equipment',
    'javascript:void(0)',
  ])('drops a mismatched Equipment anchor for %s', (href) => {
    find('.menu a').setAttribute('href', href)
    expect(routes().some((link) => link.label === 'Equipment')).toBe(false)
  })

  it('requires a visible personal menu and matching, unambiguous icon and label', () => {
    const personal = find('#inventorypersonal')
    personal.style.display = 'none'
    expect(routes().some((link) => link.group === 'Personal inventory')).toBe(false)
    personal.style.display = ''
    find('.inventoryIcon').remove()
    expect(routes().some((link) => link.label === 'Ships')).toBe(false)
    const items = find('a[href$="entityType=92"]').closest('.inventory-item')
    if (!items) throw new Error('Missing fictional Items route')
    items.after(items.cloneNode(true))
    expect(routes().some((link) => link.label === 'Items')).toBe(false)
    find('.invSelected').textContent = 'Faction'
    expect(routes().some((link) => link.group === 'Personal inventory')).toBe(false)
  })

  it('keeps the way to the player’s own gear while the menu shows the gear of the faction', () => {
    const personal = find('#inventorypersonal')
    personal.insertAdjacentHTML('afterend', '<div id="inventoryfaction"><a>Ships</a></div>')
    personal.style.display = 'none'
    expect(routes().some((link) => link.group === 'Personal inventory')).toBe(true)
    find('#inventoryfaction').hidden = true
    expect(routes().some((link) => link.group === 'Personal inventory')).toBe(false)
  })

  it('withdraws conflicting routes and refuses any extra inventory parameter', () => {
    const first = find('.inventory-item')
    for (const link of first.querySelectorAll('a')) link.href = inventory + '?entityType=17'
    expect(routes().some(({ label }) => ['Vehicles', 'Ships'].includes(label))).toBe(false)
    for (const link of first.querySelectorAll('a'))
      link.href = inventory + '?entityType=17&action=Private'
    expect(routes().some(({ label }) => label === 'Ships')).toBe(false)
    expect(routes().some(({ label }) => label === 'Vehicles')).toBe(true)
  })

  it('updates replaced anchors by identity and releases all marks and observers', async () => {
    const changes = new Changes()
    const bridge = changes.own(document.createElement('meridian-bridge'))
    const spine = changes.own(document.createElement('meridian-stations'))
    const shell = enhanceFrame(frame(), changes, 'verified', false, bridge, spine)
    const links = shell.links.value
    const before = find('.menu a')
    before.replaceWith(before.cloneNode(true))
    await Promise.resolve()
    expect(find('[data-meridian-current]')).toBe(find('.menu a'))
    expect(before.hasAttribute('data-meridian-current')).toBe(false)
    expect(shell.links.value).toBe(links)
    changes.close()
    expect(find('.menu a').hasAttribute('data-meridian-route')).toBe(false)
    expect(find('.menu a').hasAttribute('data-meridian-current')).toBe(false)
    find('.menu a').remove()
    await Promise.resolve()
    expect(shell.links.value).toBe(links)
    expect(
      document.querySelector(
        '[data-meridian-current], [data-meridian-shell], [data-meridian-route]',
      ),
    ).toBeNull()
  })
})

describe('the game menu over the page', () => {
  let changes: Changes
  let button: HTMLButtonElement

  function open() {
    button.click()
    expect(find('.swc-grid').hasAttribute('data-meridian-menu-open')).toBe(true)
  }

  function closed() {
    return !find('.swc-grid').hasAttribute('data-meridian-menu-open')
  }

  function press(target: Element, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }

  beforeEach(() => {
    changes = new Changes()
    const spine = changes.own(document.createElement('meridian-stations'))
    button = document.createElement('button')
    button.className = 'game-menu'
    spine.attachShadow({ mode: 'open' }).append(button)
    const bridge = changes.own(document.createElement('meridian-bridge'))
    const { dock } = enhanceFrame(frame(), changes, 'verified', false, bridge, spine)
    button.addEventListener('click', () => {
      dock.toggleMenu()
    })
  })

  afterEach(() => {
    changes.close()
  })

  it('opens and closes from one button without touching the native menus', () => {
    const menus = ['.swc-content-rightmenu', '.header_topmenu']
    const before = menus.map((menu) => find(menu).outerHTML)
    const parents = menus.map((menu) => find(menu).parentElement)
    open()
    expect(menus.map((menu) => find(menu).outerHTML)).toEqual(before)
    expect(menus.map((menu) => find(menu).parentElement)).toEqual(parents)
    button.click()
    expect(closed()).toBe(true)
  })

  it('closes with Escape from the page, the button or a link and returns the focus', () => {
    for (const source of [document.body, button, find('.menu a')]) {
      open()
      expect(press(source, 'Escape')).toBe(true)
      expect(closed()).toBe(true)
      expect(button.matches(':focus')).toBe(true)
    }
    expect(press(find('.menu a'), 'Escape')).toBe(false)
  })

  it('leaves Escape to a text composition and to a field of the game', () => {
    open()
    const field = document.createElement('input')
    find('.menu').append(field)
    expect(press(field, 'Escape')).toBe(false)
    expect(press(button, 'Escape', { isComposing: true })).toBe(false)
    expect(closed()).toBe(false)
  })

  it('stays open for a press or focus inside and closes for one outside', () => {
    const down = (target: Element) =>
      target.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }))
    open()
    down(find('.menuswapper'))
    down(find('.header_topmenu'))
    down(button)
    find('.menu a').focus()
    find('.header_topmenu a').focus()
    expect(closed()).toBe(false)
    down(find('.swc-content-left'))
    expect(closed()).toBe(true)
    open()
    find('form input').focus()
    expect(closed()).toBe(true)
    expect(document.activeElement).toBe(find('form input'))
  })

  it('walks from the button through both menus in the order they are seen', () => {
    const stops = [
      ...find('.swc-content-rightmenu').querySelectorAll('a'),
      ...find('.header_topmenu').querySelectorAll('a'),
    ]
    open()
    expect(press(button, 'Tab')).toBe(true)
    for (const [index, stop] of stops.entries()) {
      expect(document.activeElement).toBe(stop)
      expect(press(stop, 'Tab')).toBe(index < stops.length - 1)
    }
    // The focus is back on the button, so the browser itself moves on from there.
    expect(closed()).toBe(true)
    expect(button.matches(':focus')).toBe(true)
    open()
    press(button, 'Tab')
    expect(press(find('.menu a'), 'Tab', { shiftKey: true })).toBe(true)
    expect(button.matches(':focus')).toBe(true)
    expect(closed()).toBe(false)
    expect(press(button, 'Tab', { shiftKey: true })).toBe(false)
    expect(closed()).toBe(true)
  })

  it('is closed when the player comes back to the page or turns Meridian off', () => {
    open()
    window.dispatchEvent(new Event('pagehide'))
    expect(closed()).toBe(true)
    open()
    changes.close()
    expect(closed()).toBe(true)
    expect(press(find('.menu a'), 'Escape')).toBe(false)
  })
})

it('offers a screen without a verified route on a fictional page only', () => {
  const entry = find('.menucontentarea a[href*="Equipment"]').closest('ul')
  const production = entry?.cloneNode(true)
  if (!(production instanceof HTMLElement)) throw new Error('Missing fixture entry')
  const link = production.querySelector('a')
  if (!link) throw new Error('Missing fixture link')
  link.textContent = 'Production'
  link.setAttribute('href', '/members/position/?view=Production')
  entry?.after(production)
  history.replaceState(null, '', '/members/position/?view=Production')
  const offered = (scope: 'verified' | 'fixtures') =>
    readDestinations(frame(), scope, false).some(({ link }) => link.label === 'Production')
  expect(offered('verified')).toBe(false)
  expect(offered('fixtures')).toBe(true)
})

describe('the tab of the open page', () => {
  /** The tests run at one address, so `here` is a link to it. */
  const here = () => location.pathname + location.search
  const column = (html: string) => {
    const box = document.createElement('div')
    box.innerHTML = html
    return box
  }
  const tabs = (...links: string[]) =>
    `<div class="tablecell horizontal-menu">${links.map((href) => `<a href="${href}">Tab</a>`).join('')}</div>`

  it('is the one tab that leads here', () => {
    const page = column(tabs('/vendors/?view=public', here()))
    expect(openTab({ column: page })).toBe(page.querySelectorAll('a')[1])
  })

  it.each([
    ['no tab leads here', () => tabs('/vendors/?view=public')],
    ['two tabs lead here', () => tabs(here(), here())],
    ['the row lies deeper in the page', () => `<div>${tabs(here())}</div>`],
  ])('is unknown when %s', (_, html) => {
    expect(openTab({ column: column(html()) })).toBeNull()
  })
})
