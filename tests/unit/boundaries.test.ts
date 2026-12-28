import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { controlOf } from '../../src/adapters/controls'
import { bindEquipment } from '../../src/adapters/equipment'
import { bindMarket } from '../../src/adapters/market'
import { plainLink } from '../../src/adapters/navigation'
import { bindProduction } from '../../src/adapters/production'
import type { PageScope } from '../../src/adapters/game-shell'
import { covered, drawdown } from '../../src/features/production/model'
import { createSurface } from '../../src/integration/dom'
import { connectPage } from '../../src/integration/page'
import { painterOf } from '../../src/integration/paint'
import { defaults } from '../../src/settings/model'

function find<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const item = root.querySelector<T>(selector)
  if (!item) throw new Error('Missing ' + selector)
  return item
}
function inside(host: string): ShadowRoot {
  const root = find(host).shadowRoot
  if (!root) throw new Error('Missing shadow root of ' + host)
  return root
}
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 20)
  })
function press(key: string, target: EventTarget = document.body, more: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more }),
  )
}

const heading = (label: string) => `<div class="inventory_header"><div class="inventory_middle">
  <span><span class="active"><a>${label}</a></span></span></div></div>`
const row = (id: number, name: string) => `<tbody>
  <tr class="inventory_entity_row ${id % 2 ? 'odd' : 'even'}" data-id="${id}" data-name="n" data-typename="t">
    <td><input class="id-selector" type="checkbox" value="${id}"></td>
    <td class="inventory_image"><a><img class="blockImage" alt=""></a></td>
    <td><a>Field kit</a><strong><span class="textInlineEdit">${name}</span></strong></td>
    <td class="inventory_location"><a>Deck</a></td><td>Ready</td><td class="inventoryStatusIcons"></td>
    <td><button type="button">Options</button></td></tr></tbody>`
const inventory = (label: string, names: readonly string[]) => `<div class="inventory">
  <form id="inventory-form">${heading(label)}<div class="inventory_select"></div>
  <table class="inventory_list_table"><tbody><tr class="header"><td>Select</td><td>Type</td>
    <td>Assign To</td><td>Location</td><td>Status</td><td></td><td>Options</td></tr></tbody>
    ${names.map((name, index) => row(index + 1, name)).join('')}</table>
  <div class="inventory_select"></div><div class="inventory_action_pane"></div>
  ${heading(label)}</form></div>`
const category = (label: string, value: number, count = 3) => `<div class="inventory-item">
  <a class="inventoryIcon" href="/members/inventory2/?entityType=${value}"></a>
  <div class="inventory-data-area"><div>
    <a href="/members/inventory2/?entityType=${value}">${label}</a></div>
    <div>${count}</div></div></div>`
const frame = (content: string) => `<div class="swc-grid swc-content">
  <div class="swc_header header_spacer_minwidth"><div class="header_topmenu"><ul>
    <li><a href="/rules/">Rules</a></li></ul></div><div class="header_header">Name</div>
    <div class="header_alertcontainer"><a href="/alert">Message</a></div></div>
  <div class="swc-content-left">${content}</div>
  <div class="swc-content-rightmenu"><ul class="menuswapper"></ul><div class="menucontentarea">
    <div class="rightmenuheader"><div class="header">Control</div><ul class="menu">
      <li><a href="/members/position/?action=Equipment">Equipment</a></li>
      <li><a href="/members/position/?action=Party">Party</a></li>
      <li><a href="/members/position/?action=Travel">Room Travel</a></li>
      <li><a href="/members/faction/">Faction</a></li><li><a href="/logout/">Logout</a></li></ul></div>
    <div id="inventorypersonal"><div class="invSelected">Personal</div>
      ${category('Ships', 21)}${category('Items', 92)}${category('Vehicles', 17)}
      ${category('Droids', 80)}${category('Raw Materials', 9, 0)}
      <ul class="menudark"><li><a href="/members/market/">Market</a></li></ul></div>
  </div></div></div>`

let stop: (() => void) | undefined
beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockReturnValue(window.matchMedia('not all'))
  // jsdom has no layout to observe.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined
      unobserve = () => undefined
      disconnect = () => undefined
    },
  )
})
afterEach(() => {
  stop?.()
  stop = undefined
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  window.history.replaceState(null, '', '/')
})
async function connect(markup: string, scope: PageScope, address = '/') {
  window.history.replaceState(null, '', address)
  document.body.innerHTML = markup
  const surface = createSurface('meridian-deck', '')
  stop = connectPage(surface, defaults, () => Promise.resolve(), scope)
  await flushPromises()
}
function column(content: string): HTMLElement {
  document.body.innerHTML = `<div id="column">${content}</div>`
  return find('#column')
}

const room = (name = 'Entrance') => `<div class="cockpit_layout"><div id="room_map">
  <div class="roommap"><div id="room_1" class="room" style="left: 83px; top: 42px; width: 50px; height: 50px">
    <img class="you_are_here" alt="You Are Here"></div></div>
  <div class="room_map_container_entity"><div><img alt="${name}"><strong>${name}</strong></div></div>
  </div><div id="vision_summary"></div></div>`
const travel = '/members/position/?action=Travel'

describe('another inventory in the released build', () => {
  const ships = '/members/inventory2/?entityType=21'

  it('keeps an open search while the game changes its rows', async () => {
    await connect(frame(inventory('My Owned Ships', ['Alpha', 'Beta'])), 'verified', ships)
    const bridge = find('meridian-bridge')
    press('k', document.body, { code: 'KeyK', altKey: true })
    await settle()
    const field = find<HTMLInputElement>('dialog input', inside('meridian-bridge'))
    field.value = 'cre'
    field.dispatchEvent(new Event('input'))
    find('tr.odd').style.background = 'red'
    find('tr.even').classList.add('selected')
    await settle()
    expect(find('meridian-bridge')).toBe(bridge)
    expect(field.isConnected).toBe(true)
    expect(field.value).toBe('cre')
  })
})

describe('checked gear that leaves the page', () => {
  const tray = () => find('.tally', inside('meridian-tray')).textContent.replace(/\s+/gu, ' ')

  it('is counted while it is hidden and forgotten once it is gone', async () => {
    await connect(inventory('‹ My owned ITEMS (3) ›', ['Alpha', 'Beta', 'Gamma']), 'verified')
    const [alpha, beta] = document.querySelectorAll<HTMLInputElement>('.id-selector')
    alpha?.click()
    beta?.click()
    await settle()
    expect(tray()).toContain('2 selected')
    alpha?.closest('tbody')?.remove()
    const hidden = beta?.closest('tr')
    if (hidden) hidden.style.display = 'none'
    await settle()
    expect(tray()).toContain('1 selected')
    expect(inside('meridian-tray').textContent).not.toContain('Alpha')
  })
})

describe('the game’s own markup around the items', () => {
  const items = '/members/inventory2/?entityType=92'
  const checks = () => [...document.querySelectorAll<HTMLInputElement>('input.id-selector')]

  it('takes one item out of the selection through its own check', async () => {
    await connect(
      frame(inventory('‹ My owned ITEMS (3) ›', ['Rivet', 'Ember', 'Gannet'])),
      'verified',
      items,
    )
    const heard = vi.fn()
    for (const check of checks()) {
      check.click()
      check.addEventListener('change', heard)
    }
    await settle()
    const chips = () => [...inside('meridian-tray').querySelectorAll<HTMLElement>('.drop')]
    expect(chips().map((chip) => chip.ariaLabel)).toEqual([
      'Deselect Rivet',
      'Deselect Ember',
      'Deselect Gannet',
    ])
    chips()[1]?.click()
    await settle()
    expect(checks().map((check) => check.checked)).toEqual([true, false, true])
    expect(heard).toHaveBeenCalledOnce()
    // The game can lock a row, and then its checkbox must not change.
    const [first] = checks()
    if (first) first.disabled = true
    chips()[0]?.click()
    expect(first?.checked).toBe(true)
  })

  it('orders the game’s menu without moving a node and gives everything back', async () => {
    const page = frame(inventory('‹ My owned ITEMS (1) ›', ['Rivet']))
    await connect(page, 'verified', items)
    const cells = [...document.querySelectorAll('.inventory-item')]
    const label = (cell: Element) => find('.inventory-data-area a', cell).textContent
    const place = (cell: Element) => Number(cell.getAttribute('data-meridian-order'))
    expect(cells.map(label)).toEqual(['Ships', 'Items', 'Vehicles', 'Droids', 'Raw Materials'])
    expect(cells.toSorted((a, b) => place(a) - place(b)).map(label)).toEqual([
      'Items',
      'Ships',
      'Vehicles',
      'Droids',
      'Raw Materials',
    ])
    const quiet = () => cells.filter((cell) => cell.hasAttribute('data-meridian-none')).map(label)
    expect(quiet()).toEqual(['Raw Materials'])
    const [ships] = cells
    if (ships) find('.inventory-data-area > div:nth-child(2)', ships).textContent = '0'
    await settle()
    expect(quiet()).toEqual(['Ships', 'Raw Materials'])
    stop?.()
    stop = undefined
    expect(document.querySelector('[data-meridian-order], [data-meridian-none]')).toBeNull()
  })

  it('explains an empty page below the game’s words and takes that back', async () => {
    const empty = inventory('‹ My owned ITEMS (0) ›', []).replace(
      '</table>',
      '</table><p>No items to display.</p>',
    )
    await connect(frame(empty), 'verified', items)
    await settle()
    const words = find('#inventory-form > p')
    expect(words.textContent).toBe('No items to display.')
    expect(words.nextElementSibling?.textContent).toMatch(/^Gear that you own/)
    stop?.()
    stop = undefined
    expect(document.querySelectorAll('#inventory-form > p')).toHaveLength(1)
  })
})

describe('what the game hides', () => {
  it.each([
    ['the attribute', 'hidden'],
    ['the class', 'class="hidden"'],
    ['a style', 'style="display: none"'],
  ])('is not a control, by %s, on itself or around it', (_name, how) => {
    document.body.innerHTML = `<p><button ${how}>Own</button></p><p ${how}><button>Around</button></p>`
    const [own, around] = document.querySelectorAll('button')
    expect(controlOf(own)).toBeNull()
    expect(controlOf(around)).toBeNull()
  })

  it('can no longer be pressed through a control that was read before', () => {
    document.body.innerHTML = '<p><button>Leave</button></p>'
    const pressed = vi.fn()
    const button = find('button')
    button.addEventListener('click', pressed)
    const control = controlOf(button)
    control?.press()
    find('p').hidden = true
    control?.press()
    expect(pressed).toHaveBeenCalledOnce()
  })
})

describe('a page that changes under a screen', () => {
  it('is read again when the game replaces it', async () => {
    await connect(frame(room()), 'fixtures', travel)
    const next = find('.cockpit_layout').cloneNode(true)
    if (!(next instanceof HTMLElement)) throw new Error('Expected the page')
    next.removeAttribute('data-meridian-behind')
    find('strong', next).textContent = 'Airlock'
    const before = find('meridian-screen')
    find('.cockpit_layout').replaceWith(next)
    await settle()
    expect(before.isConnected).toBe(false)
    expect(document.querySelectorAll('meridian-screen')).toHaveLength(1)
    expect(inside('meridian-screen').textContent).toContain('Airlock')
    expect(next.hasAttribute('data-meridian-behind')).toBe(true)
  })

  it('comes back after a moment in which it could not be read', async () => {
    await connect(frame(room()), 'fixtures', travel)
    const name = find('#room_map strong')
    const section = name.parentElement
    name.remove()
    await settle()
    expect(document.querySelector('meridian-screen')).toBeNull()
    section?.append(name)
    await settle()
    expect(inside('meridian-screen').textContent).toContain('Entrance')
  })

  it('repaints a picture only when it is another one', () => {
    const art = document.createElement('img')
    art.src = '/one.png'
    const thumb = painterOf(art, true)
    expect(painterOf(art, true)).toBe(thumb)
    expect(painterOf(art)).not.toBe(thumb)
    art.src = '/two.png'
    expect(painterOf(art, true)).not.toBe(thumb)
  })
})

describe('nothing goes missing in silence', () => {
  it('never shows a position as empty when its gear cannot be read', () => {
    const page = (title: string) => `<div class="cockpit_layout">
      <div id="itemsFitoutContainer"><div><div class="fitout_container">
        <div class="item_slot_container"><img class="drag_equipped_item slot item_slot"
          title="${title}" data-entityid="4" data-slot="1" data-slots="1"></div>
        <div class="drop_slot slot item_slot" id="open_slot_32"
          title="Belt - Empty (Select an item and click here to equip to this slot)"></div>
      </div></div></div>
      <div id="drop_ground"><strong>Drop Item To Floor</strong></div>
      <form id="pv_form"><input type="hidden" name="action" value="Equipment"></form></div>`
    expect(bindEquipment(column(page('Head - Hood')))?.read()).toMatchObject({
      slots: [
        { name: 'Head', gear: { name: 'Hood' } },
        { name: 'Belt', gear: null },
      ],
    })
    expect(bindEquipment(column(page('Hood')))?.read()).toBeNull()
  })

  it('says nothing about a material that the page does not list', () => {
    const draws = drawdown(
      [{ name: 'Copper', held: null, unit: '' }],
      [{ needs: [] }, { needs: [{ name: 'Copper', amount: 96 }] }],
    )
    expect(draws[1]?.[0]).toMatchObject({ short: 0, unknown: true })
    expect(covered(draws)).toBe(1)
  })

  it('counts the needs of a project once while it is being changed', () => {
    const need = `<li class="prod-need"><span class="prod-need-name">Copper</span>
      <span class="prod-need-amount">96 kg</span></li>`
    const page = `<div class="production-page"><span class="prod-location">Aster Vale</span>
      <section class="prod-line running"><h2 class="prod-status">In production</h2></section>
      <ol><li class="prod-project" data-id="a"><b class="prod-name">Lamp</b>
        <span class="prod-quantity">48 units</span><ul>${need}</ul>
        <form class="prod-form"><label class="prod-field"><span class="prod-field-name">Quantity</span>
          <input type="number" value="48"></label><ul>${need}</ul>
          <button class="prod-save" type="submit">Save</button></form></li></ol>
      <table><tr class="prod-store"><th class="prod-store-name">Copper</th>
        <td class="prod-store-held">120 kg</td></tr></table></div>`
    expect(bindProduction(column(page))?.read()).toMatchObject({
      front: { needs: [{ name: 'Copper', amount: 96 }], form: { needs: [{ amount: 96 }] } },
    })
  })
})

describe('links and numbers', () => {
  it('keeps a link that asks first or opens a window on the original page', () => {
    document.body.innerHTML = `<a href="/a">Plain</a><a href="/a" onclick="return ask()">Asks</a>
      <a href="/a" target="_blank">Window</a><a>None</a><a href="https://example.org/">Away</a>`
    const links = Array.from(document.querySelectorAll('a'), plainLink)
    expect(links).toEqual([true, false, false, false, false])
  })

  it('takes no other page with a row of links for the market', () => {
    const page = (title: string) => `<div class="horizontal-menu"><a href="?a=1">Ships</a></div>
      <table><tbody><tr><td class="menucell"><h2>${title}</h2></td></tr></tbody></table>`
    expect(bindMarket(column(page('Events')))?.read()).toBeNull()
    // The heading alone is no proof. The totals beside the list are missing here.
    expect(bindMarket(column(page('Ships Listed on the Market')))?.read()).toBeNull()
  })
})
