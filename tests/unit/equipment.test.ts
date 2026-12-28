import { describe, expect, it, vi } from 'vitest'
import { bindEquipment } from '../../src/adapters/equipment'
import {
  allGear,
  bodyChange,
  excess,
  ownersOf,
  placesFor,
  sectionsOf,
  shortlist,
  strain,
  type EquipmentModel,
  type Gear,
} from '../../src/features/equipment/model'

interface Card {
  id: string
  name: string
  type?: string
  slots?: string
  lines?: string[]
  weight?: string
  volume?: string
  more?: string
  keys?: string
  container?: boolean
}

function card({
  id,
  name,
  type = 'Field case',
  slots = '2 128',
  lines = ['Owner: Aster Vale'],
  weight = '9 kg',
  volume = '300 L',
  more = '',
  keys = '',
  container = false,
}: Card) {
  const facts = lines.map((line) => `<p>${line}</p>`).join('')
  return `<div class="item_box_wrap searchable_box" data-searchtext="${id} ${name} items">
    <div class="item_box ${container ? 'drop_container' : ''}" data-entityid="${id}">
      <div class="drag_item image_wrap" data-entityid="${id}" data-slots="${slots}"><img src="a.png"></div>
      <div class="desc_wrap"><p><strong><span class="textInlineEdit"> ${name} </span></strong></p>
        <p><a href="/rules/?Storage&ID=4">${type}</a></p>${facts}</div>
      <div class="check_wrap"><input type="checkbox" name="item[]" value="${id}"></div>
      <div class="action_wrap">${keys}<input type="button" class="expand" value="Info"></div>
      <div class="expand_wrap" style="display: none">
        <div class="desc_wrap"><p><strong>${name}</strong></p><p>${type}</p>${facts}${more}</div>
        <div class="desc_expand"><p><strong>Details:</strong></p><ul><li>Range: 400 m</li></ul></div>
        <div class="desc_expand"><p><strong>Item Stats:</strong></p>
          <p>Item ID: <a href="/members/inventory2/jump.php?entity[]=12:${id}">#${id}</a></p></div>
        <div class="desc_expand"><p><strong>Cargo Stats:</strong></p>
          <p>Weight: ${weight}</p><p>Volume: ${volume}</p></div>
      </div></div></div>`
}

const bar = (text: string) =>
  `<coloured-status-bar3 value="0.0186" value-max="0.04" title="${text}"><div class="csb3-text-overlay">${text}</div></coloured-status-bar3>`

function section(name: string, cards: string, hidden = false) {
  return `<div class="section ui-filter-section" style="${hidden ? 'display: none' : ''}">
    <h2 class="fancy"><span class="ui-toggle-checkboxes">${name}</span><span>Hide</span></h2>
    <div class="centered_item_boxes">${cards}</div></div>`
}

const empty = (code: number, name: string) =>
  `<img class="drop_slot slot slot_frame" data-slot="${code}"><img class="drop_slot slot empty_slot" data-slot="${code}">
   <div class="drop_slot slot item_slot" id="open_slot_${code}" data-slot="${code}"
     title="${name} - Empty (Select an item and click here to equip to this slot)"></div>`

function page(change: (html: string) => string = (html) => html) {
  document.body.innerHTML =
    change(`<div id="column"><div id="flashmsgArea"></div><div class="cockpit_layout">
    <div class="cockpit_nav_row"></div><div class="cockpit_row">
    <div id="cockpit_info_area"><div id="itemsFitoutContainer" class="tableheader"><div>
      <div class="fitout_container">
        <div class="item_slot_container"><img class="drag_equipped_item drag_item slot item_slot drop_container"
          title="Back - Field pack" data-entityid="700" data-slot="2" data-equipped="2" data-slots="2"></div>
        ${empty(1, 'Head')}${empty(128, 'Utility #1')}
        <img class="item_lock item_slot" title="Main weapon is not dual wielded">
        <img class="slot empty_slot"><img class="slot slot_frame">
        <div class="slot item_slot" id="open_slot_512" title="Secondary Dual - Locked (Main weapon is not dual wielded)"></div>
      </div>
      <table class="fitout_info_container"><tbody>
        <tr><th>Weight:</th><td>${bar('18.6 kg / 40 kg')}</td></tr>
        <tr><th>Volume:</th><td>${bar('1.57 m³ / 6 m³')}</td></tr>
        <tr><th>Armour:</th><td> 6 </td></tr></tbody></table>
      <div class="drop_container_fitout">
        <div id="drop_container_button" class="hidden" style="display: none"><a href="#"><input type="button" value="View Contents"></a></div>
      </div></div></div>
      <div id="cockpit_party_info"><img title="Party Size"> 1 + 1 </div>
      <div id="subviews"><div id="drop_ground"><strong>Drop Item To Floor</strong></div></div></div>
    <div class="cockpit_main_data"><form id="pv_form" method="post"><div id="marshalArea"><div>
      <span data-filter="owner"><label title="Aster Vale"><input type="checkbox" value="1:41"> Aster Vale</label>
        <label title="Rusk Adair"><input type="checkbox" value="10:52"> Rusk Adair</label></span>
      ${section(
        'Equipped Items',
        card({
          id: '700',
          name: 'Long haul',
          type: 'Field pack',
          slots: '2',
          lines: ['Equipped to Back', 'Owner: Aster Vale'],
          more: bar('12.3 kg / 20 kg') + bar('0.6 m³ / 1.2 m³'),
          keys: '<a href="/members/position/index.php?subaction=contents"><input type="button" value="Contents"></a>',
          container: true,
        }) +
          card({
            id: '701',
            name: 'Deepwell',
            type: 'Rebreather',
            slots: '1',
            lines: ['Equipped to Head', 'Owner: Rusk Adair'],
          }),
      )}
      ${section('Medical', '', true)}
      ${section('Storage', card({ id: '702', name: 'Hearthlight', weight: '22 kg', lines: ['Owner: Rusk Adair', 'Sealed by the harbor office'] }))}
      <select name="subaction" id="subaction">
        <option value="equip_items" title="Equips any selected items to your character.">Equip&nbsp;Selected&nbsp;Items</option>
        <option value="drop_items" title="Drops any equipped items.">Drop&nbsp;Selected&nbsp;Items</option></select>
      <input type="submit" name="useaction" value="Process">
      <input type="hidden" name="viewpoint" value="1:41"><input type="hidden" name="action" value="Equipment">
    </div></div></form></div></div></div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

function read(column: HTMLElement): EquipmentModel {
  const model = bindEquipment(column)?.read()
  if (!model) throw new Error('No model')
  return model as EquipmentModel
}
const named = (model: EquipmentModel, name: string): Gear => {
  const gear = model.gear.find((item) => item.name === name)
  if (!gear) throw new Error('Nothing is called ' + name)
  return gear
}

describe('equipment page', () => {
  it('reads the body, its limits and why a place is locked', () => {
    const model = read(page())
    expect(model).toMatchObject({
      title: 'Equipment',
      wearer: 'Aster Vale',
      weight: { now: 18.6, max: 40 },
      volume: { now: 1.57, max: 6 },
      facts: [
        { label: 'Armour', value: '6' },
        { label: 'Party Size', value: '1 + 1' },
      ],
    })
    expect(
      model.slots.map(({ code, name, gear, locked }) => [code, name, gear?.name, locked]),
    ).toEqual([
      [2, 'Back', 'Long haul', ''],
      [1, 'Head', undefined, ''],
      [128, 'Utility #1', undefined, ''],
      [512, 'Secondary Dual', undefined, 'Main weapon is not dual wielded'],
    ])
  })

  it('reads a card with its fold and keeps lines that it does not know', () => {
    const model = read(page())
    expect(named(model, 'Long haul')).toMatchObject({
      type: 'Field pack',
      section: 'Equipped Items',
      worn: 'Back',
      seat: 2,
      owner: 'Aster Vale',
      fits: [2],
      container: true,
      holds: { weight: { now: 12.3, max: 20 }, volume: { now: 0.6, max: 1.2 } },
      links: [{ label: 'Contents' }],
    })
    // Worn by someone else, so it is on no place of this body.
    expect(named(model, 'Deepwell')).toMatchObject({ worn: 'Head', seat: null, holds: null })
    expect(named(model, 'Hearthlight')).toMatchObject({
      worn: '',
      weight: { text: '22 kg', value: 22 },
      volume: { text: '300 L', value: 0.3 },
      lines: ['Sealed by the harbor office'],
      stats: [
        { name: 'Details', facts: [{ label: 'Range', value: '400 m', href: '' }] },
        {
          name: 'Item Stats',
          facts: [
            {
              label: 'Item ID',
              value: '#702',
              href: 'http://localhost:3000/members/inventory2/jump.php?entity[]=12:702',
            },
          ],
        },
        { name: 'Cargo Stats' },
      ],
    })
  })

  it('leaves the page alone when a part of it has another shape', () => {
    const shapes: [string | RegExp, string][] = [
      ['name="action" value="Equipment"', 'name="action" value="Party"'],
      ['class="fitout_container"', 'class="other"'],
      ['id="drop_ground"', 'id="other"'],
      ['title="Back - Field pack"', 'title="Field pack"'],
      ['title="Head - Empty', 'title="Head'],
      [/<div class="desc_wrap"><p><strong><span[^]*?<\/div>/u, ''],
    ]
    for (const [from, to] of shapes)
      expect(bindEquipment(page((html) => html.replace(from, to)))?.read() ?? null, to).toBeNull()
  })

  it('takes over an answer in words and leaves one with a control where it is', () => {
    const say = (words: string) =>
      page((html) => html.replace('id="flashmsgArea">', `id="flashmsgArea">${words}`))
    const plain = bindEquipment(say('<div class="flash-msg flash-red">It is too heavy.</div>'))
    expect(plain?.also).toHaveLength(1)
    expect(plain?.read()?.notice).toEqual({ text: 'It is too heavy.', warning: true })
    const asks = bindEquipment(say('<div class="flash-msg">Sure? <a href="#">Yes</a></div>'))
    expect(asks?.also).toEqual([])
    expect(asks?.read()?.notice).toBeNull()
  })

  it('keeps a limit unknown instead of showing none', () => {
    const model = read(page((html) => html.replaceAll('18.6 kg / 40 kg', 'Unknown')))
    expect(model.weight).toBeNull()
    expect(model.facts.map(({ label }) => label)).toEqual(['Armour', 'Party Size'])
    expect(excess(model, named(model, 'Hearthlight'))).toBe('')
  })

  it('shows what is worn even when the list has no card for it', () => {
    const model = read(
      page((html) =>
        html.replaceAll('data-entityid="700" data-slot', 'data-entityid="799" data-slot'),
      ),
    )
    expect(model.slots[0]?.gear).toMatchObject({ name: 'Field pack', seat: 2, check: null })
    expect(allGear(model)).toHaveLength(4)
  })

  it('presses each original control exactly once', () => {
    const column = page()
    const model = read(column)
    const pressed: string[] = []
    column.addEventListener('click', ({ target }) => {
      if (target instanceof Element) pressed.push(target.id || target.className || target.tagName)
    })
    named(model, 'Hearthlight').pick()
    model.slots[0]?.press()
    model.slots[1]?.press()
    model.slots[3]?.press()
    model.floor.press()
    expect(pressed).toEqual([
      'IMG',
      'drag_equipped_item drag_item slot item_slot drop_container',
      'open_slot_1',
      'drop_ground',
    ])
  })

  it('leaves checks and the chosen action to the original form', () => {
    const column = page()
    const model = read(column)
    const changed = vi.fn()
    const stop = model.watch(changed)
    const { check } = named(model, 'Hearthlight')
    check?.press()
    expect(check?.on()).toBe(true)
    expect(column.querySelectorAll('input[name="item[]"]:checked')).toHaveLength(1)
    expect(changed).toHaveBeenCalledTimes(1)
    model.action?.choose('drop_items')
    expect(model.action?.chosen()).toBe('drop_items')
    expect(model.action?.choices[0]).toEqual({
      value: 'equip_items',
      label: 'Equip Selected Items',
      note: 'Equips any selected items to your character.',
    })
    const sent = vi.fn((event: Event) => event.preventDefault())
    column.querySelector('form')?.addEventListener('submit', sent)
    model.action?.run.press()
    expect(sent).toHaveBeenCalledTimes(1)
    stop()
    changed.mockClear()
    check?.press()
    expect(changed).not.toHaveBeenCalled()
  })

  it('offers what the game shows for a selected container, and nothing before', () => {
    expect(read(page()).offers).toEqual([])
    const open = page((html) => html.replace('class="hidden" style="display: none"', ''))
    expect(read(open).offers.map(({ label }) => label)).toEqual(['View Contents'])
  })
})

describe('gear on hand', () => {
  it('narrows by place, owner and words, and keeps the headings of the page', () => {
    const model = read(page())
    const head = model.slots.find(({ code }) => code === 1) ?? null
    const names = (narrowing: Partial<Parameters<typeof shortlist>[1]>) =>
      shortlist(model.gear, { slot: null, owner: '', query: '', ...narrowing }).map(
        ({ name }) => name,
      )
    expect(names({ slot: head })).toEqual(['Deepwell'])
    expect(names({ owner: 'Rusk Adair' })).toEqual(['Deepwell', 'Hearthlight'])
    expect(names({ query: 'STORAGE harbor' })).toEqual(['Hearthlight'])
    expect(ownersOf(model.gear)).toEqual(['Aster Vale', 'Rusk Adair'])
    expect(sectionsOf(model.gear).map(({ name, gear }) => [name, gear.length])).toEqual([
      ['Equipped Items', 2],
      ['Storage', 1],
    ])
  })

  it('gives loose gear without a heading the word of its state, and never a bare number', () => {
    const loose = read(page()).gear.map((gear) => Object.assign(gear, { section: '', seat: null }))
    expect(sectionsOf(loose).map(({ name }) => name)).toEqual(['Not equipped'])
    const [first, ...others] = loose
    const worn = { ...first, seat: 1 } as (typeof loose)[number]
    expect(sectionsOf([worn, ...others]).map(({ name }) => name)).toEqual([''])
  })

  it('says what a move would do to the load', () => {
    const model = read(page())
    const loose = named(model, 'Hearthlight')
    const worn = named(model, 'Long haul')
    expect(bodyChange(null, null)).toEqual({ weight: 0, volume: 0 })
    expect(bodyChange(loose, null)).toEqual({ weight: 22, volume: 0.3 })
    expect(bodyChange(loose, 'floor')).toEqual({ weight: 0, volume: 0 })
    // Worn gear is already counted, so moving it changes nothing.
    expect(bodyChange(worn, 'body')).toEqual({ weight: 0, volume: 0 })
    expect(bodyChange(worn, 'floor')).toEqual({ weight: -9, volume: -0.3 })
    expect(excess(model, loose)).toBe('0.6 kg over the limit')
    expect(excess(model, worn)).toBe('')
  })

  it('warns about a load near its limit and over it', () => {
    expect(strain({ now: 35.9, max: 40 }, 'kg')).toBe('')
    expect(strain({ now: 38.8, max: 40 }, 'kg')).toBe('1.2 kg left')
    expect(strain({ now: 38.8, max: 40 }, 'kg', -10)).toBe('')
    expect(strain({ now: 30, max: 40 }, 'kg', 12.5)).toBe('2.5 kg over the limit')
    expect(strain({ now: 40, max: 40 }, 'kg')).toBe('0 kg left')
    expect(strain({ now: 6.27, max: 6 }, 'm³')).toBe('0.27 m³ over the limit')
  })

  it('names the places that take a piece of gear', () => {
    const { slots, gear } = read(page())
    const places = (fits: readonly number[]) =>
      gear.slice(0, 1).flatMap((first) => placesFor(slots, { ...first, fits }))
    expect(places([2, 1])).toEqual(['Head', 'Back'])
    expect(places([])).toEqual([])
  })
})
