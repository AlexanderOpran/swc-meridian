import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { acceptsFrame, detectFrame, readDestinations } from '../../src/adapters/game-shell'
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
      'Room Travel',
      'Equipment',
      'Party',
      'Items',
    ])
    expect(JSON.stringify(links)).not.toMatch(/private|logout|assigned/i)
    expect(directory(links, 'position equip')[0]?.matches).toHaveLength(1)
    expect(directory(links, 'position ships')).toHaveLength(0)
    expect(directory(links, 'inv  raw')).toHaveLength(1)
  })

  it('promotes a secondary destination into quick access', () => {
    history.replaceState(null, '', inventory + '?entityType=9#native')
    expect(quickLinks(routes()).map((link) => link.label)).toEqual([
      'Ships',
      'Vehicles',
      'Raw Materials',
      'Droids',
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

  it('leaves unrecognized routes and incomplete ownership evidence alone', () => {
    history.replaceState(null, '', '/members/unknown/')
    expect(acceptsFrame(frame(), 'verified', false)).toBe(false)
    history.replaceState(null, '', inventory + '?entityType=92')
    expect(acceptsFrame(frame(), 'verified', false)).toBe(false)
    expect(acceptsFrame(frame(), 'verified', true)).toBe(true)
    history.replaceState(null, '', inventory + '?entityType=17')
    const form = find('form')
    form.id = 'inventory-form'
    const tab =
      '<div class="inventory_header"><div class="inventory_middle"><span><span class="active"><a>[My Owned Vehicles]</a></span></span></div></div>'
    form.innerHTML = tab
    expect(acceptsFrame(frame(), 'verified', false)).toBe(false)
    form.innerHTML = tab + tab
    expect(acceptsFrame(frame(), 'verified', false)).toBe(true)
    find('form .active > a').textContent = 'Other Vehicles'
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
    expect(acceptsFrame(frame(), 'verified', false)).toBe(false)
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
    const shell = enhanceFrame(frame(), changes, 'verified', false, bridge)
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
