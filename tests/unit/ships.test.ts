import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { bindShips } from '../../src/adapters/ships'
import {
  narrow,
  nothing,
  quays,
  row as inOneRow,
  slots,
  tracks,
  whereabouts,
} from '../../src/features/ships/ledger/model'
import {
  berth,
  factsOf,
  leadStep,
  sortedSteps,
  viewsOf,
  type Ship,
  type ShipsModel,
} from '../../src/features/ships/model'
import ShipsScreen from '../../src/features/ships/ShipsScreen.vue'

enableAutoUnmount(afterEach)
// The test page has no layout and no canvas.
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

interface Row {
  id: string
  name: string
  info?: string
  commander?: string
  pilot?: string
  place?: string
  hull?: string
  shields?: string
  ionic?: string
  icons?: string
  options?: string
}

const ground = `Sector: <a href="/rules/?map=1" target="_blank">Tessaly</a><br>
  System: <a href="/rules/?map=2" target="_blank">Aster Vale</a> (-3, 41)<br>
  Planet: <a href="/rules/?map=3" target="_blank">Ember Quay</a> (12, 7)<br> Atmosphere: (4, 11)`
const yard = `Passenger in: Shipyard <em>Kestrel Yard</em> (<a href="/yard">#902</a>)<br>
  Room: Docking Bay 2<br>
  Sector: <a href="/rules/?map=1" target="_blank">Tessaly</a><br>
  System: <a href="/rules/?map=2" target="_blank">Aster Vale</a> (-3, 41)`
const deep = `Sector: <a href="/rules/?map=4" target="_blank">Lower Mere</a><br>
  System: <a href="/rules/?map=5" target="_blank">Silver Thread</a> (104, -96)`

/** The game's custom element with the bar that its script puts inside. */
function bar(tag: string, title: string, load: string) {
  const [now, max] = load.split('/')
  return `<div><${tag}-bar3 ${tag}="${now}" ${tag}-max="${max}"><coloured-status-bar3
    value="${now}" value-max="${max}" icon-title="${title}"><div>${now} / ${max}</div>
    </coloured-status-bar3></${tag}-bar3></div>`
}

const course = '<a href="/members/travel?ship=1"><img title="Set Destination"></a>'
const stats = '<a href="/members/stats?ship=1">Show Stats</a>'

const row = ({
  id,
  name,
  info = '...',
  commander = 'Tovi Arden',
  pilot = 'Sera Quill',
  place = ground,
  hull = '220/220',
  shields = '140/140',
  ionic = '90/90',
  icons = course,
  options = stats,
}: Row) => `<tbody><tr id="invent_2:${id}" class="odd inventory_entity_row" data-id="${id}"
    data-name="${name}" data-typename="Courier" data-typeid="1">
  <td rowspan="1"><input type="checkbox" name="ID[]" value="${id}" class="id-selector"></td>
  <td class="inventory_image"><a href="/large.jpg" rel="lightbox"><img class="blockImage"></a></td>
  <td>ID# <a href="/members/jump?ship=${id}">${id}</a><br>
    <strong><span id="name_${id}"><span class="textInlineEdit"> ${name} </span></span></strong><br>
    Info: <span class="textInlineEdit"> ${info} </span><br>
    Commander: <span class="textInlineEdit"> ${commander} </span><br>
    Pilot: <span class="textInlineEdit"> ${pilot} </span></td>
  <td class="inventory_location">${place}</td>
  <td>${bar('hull', 'Hull', hull)}${bar('shield', 'Shields', shields)}${bar('ionic', 'Ionic', ionic)}</td>
  <td class="inventoryStatusIcons">${icons}</td>
  <td>${options}</td></tr></tbody>`

const rows = [
  row({
    id: '11',
    name: 'Morning Tern',
    info: 'Mail run',
    icons: course + '<img title="Open To Crewlist">',
    options: `<a href="/members/garrison?ship=1">Infantry Garrison</a><br>${stats}`,
  }),
  row({ id: '12', name: 'Long Tide', place: yard }),
  row({ id: '13', name: 'Patient Heron', hull: '312/1860', shields: '0/320', pilot: 'None' }),
  row({ id: '14', name: 'Kindly Weather', place: deep, shields: '44/60' }),
]

const tabs = (kind: string, end = '') => `<div class="inventory_header">
  <div class="inventory_options">
    <img class="ui-toggler" data-target="#divSort" title="Sorting">
    <img class="ui-toggler" data-target="#divFilter" title="Filtering">
    <a href="/tags/index.php?eType=1"><img title="Manage Tags"></a></div>
  <div class="inventory_view_options"><a href="/list?View=1"><img title="Text"></a><a
    href="/list?View=2"><b><img class="border3" title=" Graphic "></b></a></div>
  <div class="inventory_middle"><span class="not-breakable"><span class="active"><a
    href="/list?Mode=3">[My Owned ${kind}]</a></span> <a href="/list?Mode=1">[My Assigned ${kind}]</a>
    <a href="/list?Mode=2">[My Piloted ${kind}]</a></span><br><span class="active">[ 1 - 4 ]</span>${end}
  </div></div>
  <div class="inventory_select"><div class="select_dropdown_area"><select class="tagSelection">
    <option value="NONE">None</option><option value="ALL">All ${kind}</option></select></div>
    <div class="bookmark_area"><a href="/list?View=2&amp;kept=1" title="Bookmark this view">#</a></div>
  </div>`

const pane = (label: string, field: string, name = 'input_pane') => `<div class="${name}">
  <div class="${name}_label">${label}</div><div class="${name}_field">${field}</div></div>`

const actions = `<div class="inventory_action_pane">
  <div class="inventory_action_selector"><select id="eActionType"><optgroup label="Actions">
    <option hidden disabled selected value="">Inventory Actions</option>
    <option value="1">Assign / Unassign</option><option value="3">Makeover</option>
    <option value="5">Modify Crewlist</option><option value="7">Show on Galactic Map</option>
    <option value="12">Set Open To</option><option value="18">Create Party</option>
  </optgroup></select></div>
  <div class="inventory_action_details"><div id="inventory_action_errors"></div>
    <div id="action_pane_1" class="action_pane hidden"><div class="action_pane_container">
      ${pane('<label for="who">Name</label>', '<input id="who" type="text" class="ui-autocomplete-input">', 'name_panel')}
      ${pane('<label for="as_pilot">Pilot</label>', '<input id="as_pilot" type="checkbox">')}
      ${pane('Reason', '<input type="text" maxlength="12">')}
      <div id="more" class="input_pane hidden"><input type="checkbox"></div></div>
      <div class="action_help_text">Leave the name blank to unassign.</div></div>
    <div id="action_pane_3" class="action_pane hidden"><input type="text"></div>
    <div id="action_pane_5" class="action_pane hidden"><div class="action_pane_container">
      ${pane('<label for="list">Name</label>', '<input id="list" type="text"> <br> (Separated by semicolon)', 'name_panel')}
      ${pane('<label for="add">Allow Access</label>', '<input id="add" type="radio" name="how" value="1">')}
      ${pane('<label for="drop">Remove</label>', '<input id="drop" type="radio" name="how" value="2">')}
      </div></div>
    <div id="action_pane_7" class="action_pane hidden"></div>
    <div id="action_pane_12" class="action_pane hidden"><div class="action_pane_container">
      <strong>Set Open To:</strong><label><input type="radio" name="access" value="0"> Crewlist Only</label>
      <label><input type="radio" name="access" value="2"> All</label></div></div>
    <div class="inventory_action_go"><input id="button-submit" type="button" value="Process"></div>
    <div id="action_confirm_pane" style="display: none"><div id="action_confirm_pane_3"
      class="action_confirm_pane"><h2>Confirm Asset Makeover</h2></div></div></div></div>`

const list = (body: string) => `<table class="inventory_list_table"><tbody>
  <tr class="header"><td>Select</td><td>Type</td></tr></tbody>${body}</table>`

function page(change: (html: string) => string = (html) => html, body = rows.join('')) {
  document.body.innerHTML = change(`<style>.hidden { display: none }</style><div id="column">
    <div id="flashmsgArea"></div><div class="inventory"><form id="sort"></form>
    <form id="inventory-form" name="inventory">${tabs('Ships')}
      <div id="divSelectMsg" class="hidden"></div>
      <div id="inventory-page-selected" class="hidden">All <b>4</b> entities on this page are
        selected. <a class="inventory-set-tag-selection"><u>Select all <b>9</b> in this inventory.</u></a></div>
      ${list(body)}${actions}${tabs('Ships')}</form></div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  // The game shows the pane of the action. Some actions have none.
  const select = column.querySelector<HTMLSelectElement>('#eActionType')
  select?.addEventListener('change', () => {
    for (const part of column.querySelectorAll('.action_pane'))
      part.classList.toggle('hidden', part.id !== 'action_pane_' + select.value)
  })
  return column
}

function read(column: HTMLElement): ShipsModel {
  const model = bindShips(column)?.read()
  if (!model) throw new Error('No model')
  return model as ShipsModel
}

function named(model: ShipsModel, name: string): Ship {
  const ship = model.ships.find((candidate) => candidate.name === name)
  if (!ship) throw new Error(`No ${name}`)
  return ship
}

function part<T extends Element>(column: Element, selector: string): T {
  const element = column.querySelector<T>(selector)
  if (!element) throw new Error(`No ${selector}`)
  return element
}

function choose(column: HTMLElement, value: string) {
  read(column).action?.choose(value)
  const { action } = read(column)
  if (!action) throw new Error('No action')
  return action
}

const views = viewsOf(true, read(page()).ships)
const post = (ship: Ship, role: string) => ship.posts.find((entry) => entry.role === role)?.name
const cells = (ship: Ship, id: string, all = views) =>
  all.filter((view) => view.id === id).flatMap((view) => view.columns.map((c) => c.read(ship)))

describe('ships page', () => {
  it('reads what the game writes about a ship', () => {
    const model = read(page())
    expect(model).toMatchObject({
      title: 'Ships',
      noun: { one: 'ship', many: 'ships' },
      place: [],
      notice: null,
      range: '',
      reach: null,
    })
    const tern = named(model, 'Morning Tern')
    expect(tern).toMatchObject({
      kind: 'Courier',
      info: 'Mail run',
      place: ['Tessaly', 'Aster Vale', 'Ember Quay'],
      moored: false,
      posts: [
        { role: 'Pilot', name: 'Sera Quill' },
        { role: 'Commander', name: 'Tovi Arden' },
      ],
      alarms: [],
      marks: ['Open To Crewlist'],
      notes: [],
      lines: [],
      more: false,
    })
    expect(tern.tag?.text).toBe('11')
    expect(tern.spots.map(({ label, name, at }) => [label, name, at])).toEqual([
      ['Atmosphere', '', '4, 11'],
      ['Planet', 'Ember Quay', '12, 7'],
      ['System', 'Aster Vale', '-3, 41'],
      ['Sector', 'Tessaly', ''],
    ])
    // The link keeps its target.
    expect(tern.spots[1]?.map).toEqual({
      href: new URL('/rules/?map=3', location.href).href,
      apart: true,
    })
    expect(named(model, 'Patient Heron')).toMatchObject({
      info: '',
      alarms: ['Hull damaged', 'Shields down'],
    })
    expect(post(named(model, 'Patient Heron'), 'Pilot')).toBe('')
  })

  it('tells a ship that lies inside another thing', () => {
    const tide = named(read(page()), 'Long Tide')
    expect(tide).toMatchObject({ moored: true, place: ['Tessaly', 'Aster Vale', 'Kestrel Yard'] })
    expect(tide.spots.slice(0, 2)).toMatchObject([
      { label: 'Room', name: 'Docking Bay 2' },
      { label: 'Shipyard', name: 'Kestrel Yard' },
    ])
    expect(berth(tide)).toEqual({ text: 'Docking Bay 2', at: '' })
    expect(berth(named(read(page()), 'Kindly Weather'))).toEqual({ text: 'System', at: '104, -96' })
  })

  it('says nothing about a part that it can not read', () => {
    const broken = page((html) =>
      html
        .replace(bar('hull', 'Hull', '220/220'), '<div>Hull unknown</div>')
        .replace(/Pilot: <span[^>]*> Sera Quill <\/span>/u, ''),
    )
    const model = read(broken)
    const tern = named(model, 'Morning Tern')
    expect(tern.gauges.map(({ name }) => name)).toEqual(['Shields', 'Ionic'])
    expect(post(tern, 'Pilot')).toBeNull()
    expect(cells(tern, 'condition')[0]).toBeNull()
    expect(cells(tern, 'overview')[2]).toBeNull()
    expect(tern.notes).toEqual([{ text: 'Hull unknown', warning: false }])
    // Null means that the page doesn't say. Only an empty name means that nobody is assigned.
    expect(
      factsOf(model.ships)
        .find(({ id }) => id === 'vacant')
        ?.test(tern),
    ).toBe(false)
  })

  it('reads a bar before the game has drawn it, and none where a ship has none', () => {
    const bare = '<div><hull-bar3 hull="200" hull-max="220"></hull-bar3></div>'
    const model = read(
      page((html) =>
        html
          .replace(bar('hull', 'Hull', '220/220'), bare)
          .replace(bar('shield', 'Shields', '140/140'), bar('shield', 'Shields', '0/0')),
      ),
    )
    const { gauges, alarms } = named(model, 'Morning Tern')
    expect(gauges.map(({ load }) => load)).toEqual([
      { now: 200, max: 220 },
      { now: 0, max: 0 },
      { now: 90, max: 90 },
    ])
    expect(alarms).toEqual(['Hull damaged'])
  })

  it('keeps a ship while the game edits its name or its pilot in the row', () => {
    const column = page()
    part(column, '#name_11').innerHTML = '<input type="text" value="Morning T">'
    part(column, '#name_12')
      .closest('td')
      ?.lastElementChild?.replaceChildren(document.createElement('input'))
    const model = read(column)
    expect(named(model, 'Morning Tern').key).toBe(1)
    expect(post(named(model, 'Long Tide'), 'Pilot')).toBeNull()
  })

  it('shows more that a row says in the words of the page', () => {
    const extra = '<tr><td colspan="7">Under repair until Day 40 <a href="/x">Cancel</a></td></tr>'
    const model = read(
      page((html) =>
        html
          .replace(/(ID# .*?<br>)/u, '$1Owner: Harbor Trust<br>')
          .replace(
            '</tr></tbody><tbody><tr id="invent_2:12"',
            `</tr>${extra}</tbody><tbody><tr id="invent_2:12"`,
          )
          .replace('id="name_11"', 'id="name_11" class="protected-asset-font"'),
      ),
    )
    const tern = named(model, 'Morning Tern')
    expect(tern.lines).toEqual([{ label: 'Owner', value: 'Harbor Trust' }])
    expect(tern.marks).toEqual(['Open To Crewlist', 'Protected'])
    expect(tern.notes).toEqual([{ text: 'Under repair until Day 40 Cancel', warning: false }])
    expect(tern.more).toBe(true)
    expect(narrow(model.ships, [], 'harbor')).toEqual([tern])
  })

  it('keeps the menus of the page: its lists, its looks and its tools', () => {
    const column = page()
    const { nav = [] } = read(column)
    expect(nav.map(({ label, links }) => [label, links.map((link) => link.label)])).toEqual([
      ['Owned', ['Owned']],
      ['Assigned', ['Assigned']],
      ['Piloted', ['Piloted']],
      ['View', ['Text', 'Graphic']],
      ['Tools', ['Sort', 'Filter', 'Manage Tags', 'Bookmark']],
    ])
    expect(nav.flatMap(({ links }) => links).filter(({ current }) => current)).toMatchObject([
      { label: 'Owned' },
      { label: 'Graphic' },
    ])
    const pressed = vi.fn()
    part(column, '[data-target="#divFilter"]').addEventListener('click', pressed)
    nav.at(-1)?.links[1]?.press?.()
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('says which part of a longer list this is', () => {
    const more = '<a href="/list?StartRow=4">[ 5 - 9 ]</a>'
    const model = read(
      page((html) => html.replaceAll('[ 1 - 4 ]</span>', '[ 1 - 4 ]</span>' + more)),
    )
    expect(model.range).toBe('1 – 4')
    expect(model.pages.map(({ label }) => label)).toEqual(['5 – 9'])
  })

  it('repeats the words of an empty or a filtered list', () => {
    const empty =
      '<tbody><tr class="empty_row"><td colspan="7">You have no ships.</td></tr></tbody>'
    const filter = '<tbody><tr class="filter_row"><td colspan="7">Name: tern</td></tr></tbody>'
    expect(read(page(undefined, empty))).toMatchObject({ ships: [], empty: 'You have no ships.' })
    expect(read(page(undefined, filter + rows.join('')))).toMatchObject({ filter: 'Name: tern' })
  })

  it('names what is wrong, the worst first, and otherwise what is not full', () => {
    const wreck = row({
      id: '15',
      name: 'Low Bell',
      hull: '4/220',
      shields: '0/140',
      ionic: '0/90',
    })
    const model = read(page(undefined, rows.join('') + wreck))
    const condition = (name: string) => cells(named(model, name), 'overview')[0]
    expect(condition('Morning Tern')).toMatchObject({ alarms: [], state: '' })
    expect(condition('Kindly Weather')).toMatchObject({ alarms: [], state: 'Shields 44 of 60' })
    expect(condition('Low Bell')).toMatchObject({
      alarms: ['Hull damaged', 'Shields down', 'No ionic power'],
      gauges: [{ form: 'plates' }, { form: 'field' }, { form: 'cells' }],
    })
  })

  it('keeps one order in every view: condition, place, people, next step', () => {
    expect(views.map(({ columns }) => columns.map(({ name }) => name))).toEqual([
      ['Condition', 'Position', 'Pilot', 'Commander', 'Course'],
      ['Hull', 'Shields', 'Ionic', 'Position', 'Pilot'],
      ['Condition', 'Position', 'System', 'Sector', 'Next step'],
      ['Condition', 'Position', 'Pilot', 'Commander', 'Open to'],
    ])
    // A narrow row leaves out the extra columns and keeps the order of the others.
    const small = views.map(({ columns }) =>
      slots(columns)
        .filter(({ slot }) => slot !== 'extra')
        .map(({ name }) => name),
    )
    expect(small).toEqual([
      ['Condition', 'Position', 'Pilot'],
      ['Hull', 'Shields', 'Ionic'],
      ['Position', 'System', 'Next step'],
      ['Pilot', 'Commander', 'Open to'],
    ])
    expect(tracks(views[0].columns)).toBe(
      'var(--room-condition) var(--room-state) var(--room-person) var(--room-person) var(--room-key)',
    )
  })

  it('names the place in the row once no heading does', () => {
    const { ships } = read(page())
    const place = (ship: Ship | undefined, grouped: boolean) =>
      ship && cells(ship, 'overview', viewsOf(grouped, ships))[1]
    expect(place(ships[0], true)).toMatchObject({ text: 'Atmosphere', note: '4, 11' })
    expect(place(ships[0], false)).toMatchObject({ text: 'Ember Quay', note: 'Atmosphere 4, 11' })
    expect(inOneRow(ships, ships)[0]?.entries).toEqual(ships)
  })

  it('leads with the destination and leaves out an unsafe link', () => {
    const unsafe = '<a href="javascript:alert(1)">Scuttle</a>'
    const model = read(page((html) => html.replace(`${stats}</td>`, `${stats}${unsafe}</td>`)))
    const tern = named(model, 'Morning Tern')
    expect(sortedSteps(tern.steps).map(({ label }) => label)).toEqual([
      'Set Destination',
      'Show Stats',
      'Infantry Garrison',
    ])
    expect(leadStep(tern.steps)?.href).toBe(new URL('/members/travel?ship=1', location.href).href)
    expect(tern.more).toBe(true)
  })

  it('presses an original control exactly once', () => {
    const column = page()
    const model = read(column)
    const pressed = vi.fn()
    column.addEventListener('click', (event) => {
      event.preventDefault()
      if (event.target instanceof Element) pressed(event.target.className || event.target.id)
    })
    const tern = named(model, 'Morning Tern')
    tern.check?.press()
    tern.enlarge?.()
    model.action?.run?.press()
    expect(pressed.mock.calls.flat()).toEqual(['id-selector', '', 'button-submit'])
  })

  it('checks many with the list of the game and shows how far that reaches', () => {
    const column = page()
    const model = read(column)
    const heard = vi.fn()
    const list = part<HTMLSelectElement>(column, '.tagSelection')
    list.addEventListener('change', () => {
      heard(list.value)
    })
    expect(model.sets.map(({ label }) => label)).toEqual(['All Ships'])
    model.sets[0]?.choose()
    model.selectNone?.()
    expect(heard.mock.calls.flat()).toEqual(['ALL', 'NONE'])

    part(column, '#inventory-page-selected').classList.remove('hidden')
    const { reach } = read(column)
    expect(reach?.text).toBe('All 4 entities on this page are selected.')
    expect(reach?.way?.label).toBe('Select all 9 in this inventory.')
    const pressed = vi.fn()
    part(column, '.inventory-set-tag-selection').addEventListener('click', pressed)
    reach?.way?.press()
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('leaves an unfamiliar page alone', () => {
    // Other inventories use the same form.
    for (const [from, to] of [
      [/My (\w+) Ships/gu, 'My $1 Asteroids'],
      [/My Owned Ships/gu, 'Faction Ships'],
      [/id="flashmsgArea"/u, 'id="other"'],
      [/id="inventory-form"/u, 'id="other"'],
    ] as const)
      expect(bindShips(page((html) => html.replace(from, to))), String(from)).toBeNull()
    for (const [from, to] of [
      [/inventory_list_table/u, 'inventory_tree'],
      [/data-id="13"/u, 'data-id="11"'],
      [/data-id="13"/u, ''],
      [/inventory_location/u, 'other'],
      [/<td class="inventoryStatusIcons">/u, '<td></td><td class="inventoryStatusIcons">'],
      [/<\/tr>(?=<\/tbody><tbody><tr id="invent_2:12")/u, '<td>New here</td></tr>'],
      [/class="odd inventory_entity_row"/u, 'class="other"'],
      [/class="odd inventory_entity_row"/u, 'class="odd inventory_entity_row hidden"'],
      [/<div class="inventory_middle">/u, '<div></div><div class="inventory_middle">'],
    ] as const)
      expect(bindShips(page((html) => html.replace(from, to)))?.read(), String(from)).toBeNull()
  })
})

describe('ships action', () => {
  it('offers what the game offers and shows the pane that it opens', () => {
    const column = page()
    const closed = read(column).action
    expect(closed).toMatchObject({ prompt: 'Inventory Actions', fields: [], elsewhere: '' })
    expect(closed?.choices.map(({ label }) => label)).toEqual([
      'Assign / Unassign',
      'Makeover',
      'Modify Crewlist',
      'Show on Galactic Map',
      'Set Open To',
      'Create Party',
    ])
    const { fields, help, elsewhere } = choose(column, '1')
    expect(fields.map(({ label, kind, limit }) => [label, kind, limit])).toEqual([
      ['Name', 'text', null],
      ['Pilot', 'check', null],
      ['Reason', 'text', 12],
    ])
    expect([help, elsewhere]).toEqual(['Leave the name blank to unassign.', ''])
    part(column, '#more').classList.remove('hidden')
    expect(read(column).action?.fields).toHaveLength(4)
    for (const value of ['7', '18'])
      expect(choose(column, value)).toMatchObject({ fields: [], elsewhere: '' })
  })

  it('writes into the fields of the page and tells it so', () => {
    const column = page()
    const { fields } = choose(column, '1')
    const heard: string[] = []
    for (const type of ['input', 'change'])
      column.addEventListener(type, ({ target }) => {
        if (target instanceof HTMLInputElement) heard.push(`${type} ${target.id || 'reason'}`)
      })
    fields[0]?.set('Bram Holt')
    fields[1]?.set('on')
    fields[1]?.set('on')
    fields[2]?.set('Mail')
    expect(part<HTMLInputElement>(column, '#who').value).toBe('Bram Holt')
    expect(part<HTMLInputElement>(column, '#as_pilot').checked).toBe(true)
    // The page's list of suggestions would open beside its hidden field.
    expect(heard).toEqual([
      'change who',
      'input as_pilot',
      'change as_pilot',
      'input reason',
      'change reason',
    ])
  })

  it('offers one of a few as the game groups them', () => {
    const column = page()
    const [who, how] = choose(column, '5').fields
    expect(who?.hint).toBe('Separated by semicolon')
    expect(how).toMatchObject({ kind: 'pick', label: '' })
    expect(how?.options.map(({ label }) => label)).toEqual(['Allow Access', 'Remove'])
    how?.set('1')
    expect(how?.value()).toBe('1')
    expect(part<HTMLInputElement>(column, '#drop').checked).toBe(true)
    const [access] = choose(column, '12').fields
    expect(access?.label).toBe('Set Open To')
    expect(access?.options.map(({ label }) => label)).toEqual(['Crewlist Only', 'All'])
  })

  it('leaves what the game asks about to the original page', () => {
    const column = page()
    expect(choose(column, '3')).toMatchObject({ fields: [] })
    expect(read(column).action?.elsewhere).toContain('The game asks once more')
    part<HTMLElement>(column, '#action_confirm_pane').style.display = ''
    expect(read(column).notice).toEqual({
      text: 'The game asks: Confirm Asset Makeover. Answer it on the original page.',
      warning: true,
    })
    // A pane with an unknown field needs the original page as well.
    const other = page((html) =>
      html.replace('maxlength="12"', '').replace('id="who" type="text"', 'id="who" type="file"'),
    )
    expect(choose(other, '1')).toMatchObject({
      fields: [],
      elsewhere: 'Finish this on the original page.',
    })
  })

  it('repeats a refusal and the answer of the page', () => {
    const column = page()
    const flash = part(column, '#flashmsgArea')
    flash.innerHTML = '<div class="flash-msg">2 ships updated.</div>'
    expect(read(column).notice).toEqual({ text: '2 ships updated.', warning: false })
    flash.innerHTML = '<div class="flash-msg flash-red">Failed. <a href="/why">Why?</a></div>'
    expect(read(column).notice).toEqual({
      text: 'Failed. Why? The original page has more about this.',
      warning: true,
    })
    part(column, '#inventory_action_errors').textContent = 'Select a ship first.'
    expect(read(column).notice).toEqual({ text: 'Select a ship first.', warning: true })
  })

  it('hears a check that the game changes without a word', () => {
    vi.useFakeTimers()
    const column = page()
    const box = part<HTMLInputElement>(column, '.id-selector')
    // The game answers after all other listeners.
    const answer = () => {
      box.checked = true
    }
    document.addEventListener('change', answer)
    const seen: boolean[] = []
    const release = read(column).watch(() => seen.push(box.checked))
    read(column).sets[0]?.choose()
    vi.runAllTimers()
    expect(seen.at(-1)).toBe(true)
    const { length } = seen
    release()
    read(column).sets[0]?.choose()
    vi.runAllTimers()
    expect(seen).toHaveLength(length)
    document.removeEventListener('change', answer)
    vi.useRealTimers()
  })
})

describe('ships screen', () => {
  const screenOf = (column: HTMLElement) =>
    mount(ShipsScreen, { props: { model: read(column) }, attachTo: document.body })

  it('shows up to three ships in full and more of them as a list', () => {
    const alone = screenOf(page(undefined, rows[0]))
    expect(alone.findAll('.vessel.alone')).toHaveLength(1)
    expect(alone.find('.tools').exists()).toBe(false)
    expect(alone.text()).toContain('Mail run')
    expect(alone.get('.gauge-words').text()).toBe('220 of 220')
    expect(alone.get('.primary').text()).toContain('Set Destination')
    alone.unmount()
    const few = screenOf(page(undefined, rows.slice(0, 3).join('')))
    expect(few.findAll('.vessel:not(.alone)')).toHaveLength(3)
    few.unmount()
    const many = screenOf(page())
    expect(many.find('.vessel').exists()).toBe(false)
    expect(many.findAll('[data-row]')).toHaveLength(4)
  })

  it('draws the condition only of ships that are not at full strength', () => {
    const screen = screenOf(page())
    const drawn = screen
      .findAll('[data-row]')
      .filter((row) => row.find('.trio').exists())
      .map((row) => row.get('.row-name').text())
    expect(drawn).toEqual(['Patient Heron,', 'Kindly Weather,'])
    expect(screen.get('[data-row] .cell').text()).toBe('Sound')
  })

  it('checks a ship on its card through the original box', async () => {
    const column = page(undefined, rows[0])
    const screen = screenOf(column)
    screen.get<HTMLInputElement>('.card-check input').element.click()
    await nextTick()
    expect(part<HTMLInputElement>(column, '.id-selector').checked).toBe(true)
    expect(screen.get('.dock').text()).toContain('1 selected')
  })

  it('shows in the dock only what the page took, and Enter in a field does nothing', async () => {
    const column = page()
    part<HTMLElement>(column, '.id-selector').click()
    choose(column, '1')
    // This page changes the name to capitals and refuses the box without a message.
    const name = part<HTMLInputElement>(column, '#who')
    name.addEventListener('change', () => {
      name.value = name.value.toUpperCase()
    })
    const box = part<HTMLInputElement>(column, '#as_pilot')
    box.addEventListener('change', () => {
      box.checked = false
    })
    const processed = vi.fn()
    part(column, '#button-submit').addEventListener('click', processed)
    const screen = screenOf(column)
    const field = screen.get<HTMLInputElement>('.deed-form input[type="text"]')
    await field.setValue('Bram Holt')
    expect(field.element.value).toBe('BRAM HOLT')
    const tick = screen.get<HTMLInputElement>('.deed-form input[type="checkbox"]')
    for (const press of [1, 2]) {
      tick.element.click()
      expect([press, tick.element.checked, box.checked]).toEqual([press, false, false])
    }
    expect(field.element.form).toBeNull()
    expect(processed).not.toHaveBeenCalled()
    await screen.get('.deed-run').trigger('click')
    expect(processed).toHaveBeenCalledTimes(1)
  })

  it('takes one ship out of the set and moves the focus to the next way out', async () => {
    const column = page()
    const boxes = [...column.querySelectorAll<HTMLInputElement>('.id-selector')]
    for (const box of boxes.slice(0, 3)) box.click()
    const pressed = vi.fn()
    for (const box of boxes) box.addEventListener('click', pressed)
    const screen = screenOf(column)
    const state = () => boxes.map(({ checked }) => checked)
    const ways = () => screen.findAll<HTMLButtonElement>('.drop')
    const focused = () => document.activeElement?.getAttribute('aria-label')
    expect(ways().map((way) => way.attributes('aria-label'))).toEqual([
      'Deselect Morning Tern',
      'Deselect Long Tide',
      'Deselect Patient Heron',
    ])
    await ways()[1]?.trigger('click')
    expect(state()).toEqual([true, false, true, false])
    expect(focused()).toBe('Deselect Patient Heron')
    // After the last token, focus moves back to the one before it.
    await ways()[1]?.trigger('click')
    expect(focused()).toBe('Deselect Morning Tern')
    await ways()[0]?.trigger('click')
    await nextTick()
    expect(state()).toEqual([false, false, false, false])
    expect(pressed).toHaveBeenCalledTimes(3)
    expect(screen.find('.dock').exists()).toBe(false)
    expect(focused()).toBe('Select Morning Tern')
  })

  it('narrows with keys that are on or off and never with a box', async () => {
    const screen = screenOf(page())
    const key = screen.get('.fact')
    expect(key.find('input, .lens, .pin').exists()).toBe(false)
    expect(key.attributes('aria-pressed')).toBe('false')
    await key.trigger('click')
    expect(key.attributes('aria-pressed')).toBe('true')
    expect(screen.findAll('[data-row]')).toHaveLength(1)
    await key.trigger('click')
    expect(screen.findAll('[data-row]')).toHaveLength(4)
  })
})

/** One entry of another list, with the bars and the lines that the kind has. */
function entry(id: string, name: string, facts: string, bars: string) {
  return row({ id, name })
    .replace(/Commander: [\s\S]*?<\/td>/u, `${facts}</td>`)
    .replace(/<td><div><hull-bar3[\s\S]*?<\/td>/u, `<td>${bars}</td>`)
}
const health = (now: number, max: number) =>
  `<div><hp-bar3 hp="${now}" hp-max="${max}"><coloured-status-bar3 value="${now}" value-max="${max}"
    tooltip-prefix="HP"><div>${now} / ${max}</div></coloured-status-bar3></hp-bar3></div>`
const shelf = (kind: string, body: string) =>
  page((html) => html.replaceAll('Ships]', `${kind}]`).replaceAll('My Piloted', 'My Managed'), body)

describe('the other lists of the inventory', () => {
  it.each([
    'Vehicles',
    'Droids',
    'NPCs',
    'Creatures',
    'Stations',
    'Facilities',
    'Cities',
    'Planets',
    'Raw Materials',
  ])('reads %s like ships', (kind) => {
    const model = read(shelf(kind, rows.join('')))
    expect(model.title).toBe(kind)
    expect(model.ships).toHaveLength(4)
  })

  it('leaves a list alone that it does not know', () => {
    expect(bindShips(shelf('Asteroids', rows.join('')))).toBeNull()
  })

  it('reads the health of a person and shows it instead of a hull', () => {
    const guard = entry('21', 'Rusk Adair', 'Race: Human<br>Level: 3', health(46, 80))
    const medic = entry('22', 'Nessa Brandt', 'Race: Human<br>Level: 2', health(64, 64))
    const { ships } = read(shelf('NPCs', guard + medic))
    expect(ships.map(({ alarms }) => alarms)).toEqual([['Wounded'], []])
    const [overview] = viewsOf(true, ships)
    // Every level differs and the race doesn't, so the level comes first.
    expect(overview.columns.map(({ name }) => name)).toEqual([
      'Condition',
      'Position',
      'Level',
      'Race',
      'Course',
    ])
    expect(ships.slice(1, 2).map((ship) => overview.columns[0]?.read(ship))).toMatchObject([
      { fine: 'Unharmed' },
    ])
    expect(factsOf(ships).map(({ name }) => name)).toEqual(['Wounded'])
  })

  it('names the people as the list does', () => {
    const facts = 'Manager: None<br>Operator: Nell Ostrand'
    const mine = entry('31', 'Coldwell Mine', facts, bar('hull', 'Hull', '900/900'))
    const { ships } = read(shelf('Facilities', mine))
    expect(ships[0]?.posts).toMatchObject([
      { role: 'Operator', mark: 'pilot', name: 'Nell Ostrand' },
      { role: 'Manager', mark: 'commander', name: '' },
    ])
    expect(viewsOf(true, ships).map(({ name }) => name)).toContain('People')
    expect(factsOf(ships).map(({ name }) => name)).toEqual(['Damaged', 'No operator'])
  })

  it('has no columns for bars and people that nothing in the list has', () => {
    const ore = entry('41', 'Ferrite', 'Quantity: 1,240 tons', '')
    const { ships } = read(shelf('Raw Materials', ore))
    expect(viewsOf(true, ships).map(({ name }) => name)).toEqual(['Overview', 'Location'])
    expect(factsOf(ships)).toEqual([])
  })

  it('opens an empty list, which has no range, and leads to the market', () => {
    const vacant =
      '<tbody><tr class="empty_row"><td colspan="7">No Vehicles to Display.</td></tr></tbody>'
    const column = page(
      (html) =>
        html
          .replaceAll('Ships]', 'Vehicles]')
          .replaceAll('<br><span class="active">[ 1 - 4 ]</span>', '')
          .replace(
            '<div id="column">',
            `<div class="menucontentarea"><a href="/members/market/">Market</a></div><div id="column">`,
          ),
      vacant,
    )
    const model = read(column)
    expect(model).toMatchObject({ ships: [], empty: 'No Vehicles to Display.', range: '' })
    expect(model.market).toBe(new URL('/members/market/', location.href).href)
  })

  it('keeps other links beside the tools', () => {
    const manifests = '<a href="/members/manifests/">Manage Manifests</a></div>'
    const model = read(
      page((html) =>
        html.replaceAll('title="Manage Tags"></a></div>', `title="Manage Tags"></a>${manifests}`),
      ),
    )
    expect(JSON.stringify(model.nav)).toContain('Manage Manifests')
  })
})

describe('ledger', () => {
  it('keeps the order of the game for places and ships, also under a filter', () => {
    const { ships } = read(page())
    const names = (shown: readonly Ship[]) => quays(ships, shown).map(({ name }) => name)
    expect(names(ships)).toEqual(['Ember Quay', 'Kestrel Yard', 'Silver Thread'])
    const damaged = narrow(
      ships,
      factsOf(ships).filter(({ id }) => id === 'damaged'),
      '',
    )
    expect(quays(ships, damaged)).toMatchObject([
      { name: 'Ember Quay', within: 'Aster Vale, Tessaly', total: 2 },
    ])
  })

  it('finds a ship by any word that the page shows for it', () => {
    const { ships } = read(page())
    const found = (words: string) => narrow(ships, [], words).map(({ name }) => name)
    expect(found('mere')).toEqual(['Kindly Weather'])
    expect(found('courier  kestrel')).toEqual(['Long Tide'])
    expect(found('shields down')).toEqual(['Patient Heron'])
    expect(found('crewlist')).toEqual(['Morning Tern'])
    expect(found('nobody')).toEqual([])
  })

  it('says where all of them are and why nothing is left', () => {
    const { ships, noun } = read(page())
    const facts = factsOf(ships)
    expect(whereabouts(ships)).toBe('in 3 places')
    expect(nothing(facts, '', noun)).toBe('No ship is damaged and without a pilot.')
    expect(nothing(facts.slice(0, 1), 'tern', noun)).toBe('No ship that is damaged matches “tern”.')
    expect(nothing([], 'tern', noun)).toBe('No ship matches “tern”.')
  })
})
