import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindCockpit } from '../../src/adapters/cockpit'
import CockpitScreen from '../../src/features/cockpit/CockpitScreen.vue'
import {
  cargoOf,
  draftOf,
  footing,
  goalOn,
  hereOn,
  loadsOf,
  targetOf,
  type CockpitModel,
} from '../../src/features/cockpit/model'

enableAutoUnmount(afterEach)

const bar = (value: number, max: number, text = `${value} / ${max}`) =>
  `<coloured-status-bar3 value="${value}" value-max="${max}"><div class="csb3-text-overlay">${text}</div></coloured-status-bar3>`
const row = (label: string, value: string) =>
  `<tr><td align="right">${label}:</td><td>${value}</td></tr>`
const card = (title: string, body: string) =>
  `<div class="cockpit_card"><div class="cockpit_card_header">${title}</div>${body}</div>`

const way = `<div class="tableheader">Reaching surface of <em>Farwater</em> in <span data-minutes="41"
  data-seconds="15">41 Minutes 15 Seconds</span><br><br>Destination (3, 6)</div>`
const side = `<div class="cockpit_info_area">
  <div class="tableheader"><div><a href="/large.jpg" rel="lightbox"><img src="/main.jpg" title="Halden Light Courier Long Tide"></a></div></div>
  <div class="tableheader"><strong><span id="rename_2_2041_1" class="textInlineEdit">Long Tide</span></strong><br>
    ID: <a href="/jump?id=2041">#2041</a><br>Owner: <a href="/profile">Aster Vale</a><br>
    Commander: <span class="textInlineEdit">Aster Vale</span><br>Pilot: <span class="textInlineEdit">None</span><br>
    Infotext: <span class="textInlineEdit">...</span><br></div>
  <div class="tableheader hidden_when_small"><div class="padded"><img src="/s.gif" title="Squadron Size"> 1 + 2</div></div>
  <div class="tableheader"><div><strong>Garrison Information</strong></div><table><tbody><tr><td>
    <a href="/garrison"><img src="/i.gif" title="Infantry Size"> 2 / 8</a></td></tr></tbody></table></div>
  <div class="tableheader"><span data-overlib-caption="Government" data-overlib-text="Lantern &lt;b&gt;Compact&lt;/b&gt;"><div><img src="/g.jpg"></div></span></div>
  <div class="tableheader">Sector: <a href="/map?sector=1" target="_blank">Lantern Reach</a><br>
    System: <a href="/map?system=1" target="_blank">Aster</a> (4, -120)<br>
    Planet: <a href="javascript:void(0)">Farwater</a> (7, 9)<br>Atmosphere: (8, 3)</div>
  ${way}<div style="clear: both;"></div></div>`

const stats = card(
  'Ship Stats',
  `<table><tbody>${row('Hull', `<hull-bar3>${bar(60, 220)}</hull-bar3>`)}
  ${row('Shields', `<shield-bar3>${bar(140, 140)}</shield-bar3>`)}
  ${row('<span class="clickable ui-toggler">Sensors</span>', bar(2, 2))}
  ${row('Sensor Range', '<img src="/r.gif" title="2"><img src="/r.gif" title="2">')}
  <tr><td colspan="2" height="10">&nbsp;</td></tr>
  <tr><td colspan="2"><img src="/l.gif" title="Landing Capacity"> <a href="/events"><img src="/e.gif" title="No New Event"></a></td></tr>
  </tbody></table>`,
)
const cargo = card(
  'Cargo Statistics',
  `<table><tbody>${row('Passengers', bar(3, 9))}
  ${row('Used Weight Capacity', bar(42, 60, '42 T / 60 T'))}${row('Remaining Weight Capacity', bar(18, 60, '18 T'))}
  </tbody></table><table><tbody><tr><td>Length: 24.0 m</td></tr></tbody></table>`,
)
const weapons = card(
  '<a href="/weapons">Weapons Summary</a>',
  `<table><tbody><tr><td><img src="/w.gif"> <span data-overlib-caption="Weapon: Light Laser"
  data-overlib-text="&lt;ul&gt;&lt;li&gt;Quantity: 2&lt;/li&gt;&lt;li&gt;Firepower: 8&lt;/li&gt;&lt;/ul&gt;&lt;img src=x onerror=alert(1)&gt;">Light Laser: 2</span></td></tr></tbody></table>`,
)
const frame = (left: string, right: string) => `<div id="column">
  <div id="flashmsgArea"><noscript><div class="flash-msg flash-red">Turn on JavaScript.</div></noscript></div>
  <div class="responsive cockpit_layout"><div class="cockpit_nav_row"><div class="cockpit_nav_bar">
    <div><a href="/squad"><input type="button" value="Squadron"></a></div></div></div>
    <div class="cockpit_row">${side}<div class="cockpit_main_data"><div class="cockpit_twin_pane">
      <div class="cockpit_twin_left">${left}</div><div class="cockpit_twin_right">${right}</div></div></div></div></div></div>`
const cockpit = frame('<img src="/sky.jpg"><img src="/frame.gif">', stats + cargo + weapons)

const at = (x: number, y: number, width: number, image = '/sea.gif') =>
  `<div style="background-image: url(${image}); position: absolute; z-index: 3; left: ${x}px; top: ${y}px; width: ${width}px; height: 25px;"></div>`
const map = `<h2 class="fancy">Planet: Farwater</h2>
  <div class="drawmap" style="width: 250px; height: 250px;" data-squaresize="25">
    <div class="drawMapTerrain">${Array.from({ length: 10 }, (_, y) => at(0, y * 25, 250)).join('')}</div>
    <div class="drawMapScannerIcons">${at(200, 75, 25, '/ship.gif')}</div>
    <div class="drawMapSensors"><div class="semitrans fogSemiTrans hidden" style="left: 0px"></div>
      <svg class="sensorSemiTrans"><path d="M175 25H250"></path></svg></div></div>`

const number = (name: string, value: number, min: number, max: number) =>
  `<input type="number" name="${name}" min="${min}" max="${max}" step="1" value="${value}">`
const form = `<form action="directed.php" method="post">
  <div><strong>Destination:</strong><br><select name="travelClass"><option value="2">Space</option>
    <option value="1" selected>Atmosphere</option><option value="0">Ground</option></select></div>
  <div><strong>Select Sector:</strong> (<span class="link">View Galaxy</span> or <span class="link">View Sector</span>)
    <select id="sectorSelector"><option value="">-- Sector --</option><option value="11" selected>Lantern Reach</option></select></div>
  <div><strong>System:</strong> <span class="link">(View System)</span> ${number('galX', 4, -500, 500)}${number('galY', -120, -500, 500)}
    or <select id="systemSelector"><option>-- System --</option><option data-galx="4" data-galy="-120" value="21" selected>Aster</option></select></div>
  <div><strong>Planet / System Position:</strong> <span class="link">(View Planet)</span> ${number('sysX', 7, 0, 19)}${number('sysY', 9, 0, 19)}
    or <select id="planetSelector"><option>-- Planet --</option>
    <option data-galx="4" data-galy="-120" data-sysx="7" data-sysy="9" value="31" selected>Farwater</option></select></div>
  <div class="hidden_space"><strong>Planet Surface: </strong> <span class="link">(View Surface)</span> ${number('surfX', 3, 0, 30)}${number('surfY', 6, 0, 30)}</div>
  <div class="hidden_atmos" style="display: none;"><strong>Ground Position:</strong> ${number('groundX', 0, 0, 21)}${number('groundY', 0, 0, 21)}</div>
  <center><input type="submit" name="save" value="Set Destination"><input type="reset" value="Reset"></center></form>`
const stasis = card(
  'Hyperspace Exit Stasis',
  `<select class="ui-ajax-selectbox"><option value="0">Exit Hyperspace on Arrival</option>
  <option value="1">Hold in Hyperspace</option></select><p class="padded">It counts for the whole party.</p>`,
)
const planner = frame(
  map,
  card('Plan Directed Travel <span id="travel_planner_spinner"> </span>', form) + stasis,
)

function page(html: string) {
  document.body.innerHTML = html
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}
function read(html: string): CockpitModel | null {
  return (bindCockpit(page(html))?.read() ?? null) as CockpitModel | null
}
function known(html: string): CockpitModel {
  const model = read(html)
  if (!model) throw new Error('Not read')
  return model
}
function plan(html = planner) {
  const model = known(html)
  if (!model.planner) throw new Error('No planner')
  return { model, planner: model.planner }
}
function node<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error('Missing ' + selector)
  return found
}

describe('Cockpit', () => {
  it('reads where the ship is and where it is bound in the words of the page', () => {
    const model = known(cockpit)
    expect(model).toMatchObject({
      title: 'Cockpit',
      place: ['Long Tide'],
      notice: null,
      planner: null,
    })
    expect(model.voyage).toEqual({
      text: 'Reaching surface of Farwater',
      time: 'in 41 Minutes 15 Seconds',
      destination: '(3, 6)',
    })
    expect(model.spots.map(({ label, name, at: square }) => [label, name, square])).toEqual([
      ['Sector', 'Lantern Reach', ''],
      ['System', 'Aster', '4, -120'],
      ['Planet', 'Farwater', '7, 9'],
      ['Atmosphere', '', '8, 3'],
    ])
    expect(model.spots[0]?.way).toMatchObject({ target: '_blank' })
    // A link that runs a script is shown as plain text.
    expect(model.spots[2]?.way).toBeNull()
  })

  it('follows the clock of the game and never counts by itself', () => {
    const column = page(cockpit)
    const binding = bindCockpit(column)
    node('[data-minutes]').textContent = '41 Minutes 14 Seconds'
    expect(binding?.read()).toMatchObject({ voyage: { time: 'in 41 Minutes 14 Seconds' } })
  })

  it('claims no way when the page names none, and keeps the words of that box', () => {
    const model = known(cockpit.replace(way, '<div class="tableheader">Docked</div>'))
    expect(model.voyage).toBeNull()
    expect(model.notes).toEqual(['Docked'])
    const view = mount(CockpitScreen, { props: { model } })
    expect(view.get('h2').text()).toBe('Farwater')
    expect(view.text()).toContain('Docked')
    expect(view.text()).not.toContain('Destination')
  })

  it('names the controls that it leaves to the original page', () => {
    const model = known(
      cockpit.replace(
        way,
        '<div class="tableheader">In hyperspace <input type="button" value="Leave"></div>',
      ),
    )
    expect(model.elsewhere).toEqual(['Leave'])
    expect(mount(CockpitScreen, { props: { model } }).text()).toContain(
      'Also on the original page: Leave',
    )
  })

  it('reads the ship and leaves out what is not set', () => {
    const { ship } = known(cockpit)
    expect(ship).toMatchObject({
      name: 'Long Tide',
      type: 'Halden Light Courier',
      id: { value: '#2041' },
    })
    expect(ship.people.map(({ label }) => label)).toEqual(['Owner', 'Commander'])
    expect(ship.crowd.map(({ label, value }) => [label, value])).toEqual([
      ['Squadron Size', '1 + 2'],
      ['Infantry Size', '2 / 8'],
      ['Government', 'Lantern Compact'],
    ])
  })

  it('reads bars, words, pictures and weapons of every card', () => {
    const { cards } = known(cockpit)
    const [condition, , arms] = cards
    expect(
      condition?.rows.map(({ label, text, meters }) => [label, text || meters[0]?.text]),
    ).toEqual([
      ['Hull', '60 / 220'],
      ['Shields', '140 / 140'],
      ['Sensors', '2 / 2'],
      ['Sensor Range', '2'],
    ])
    expect(condition?.marks.map(({ value }) => value)).toEqual(['Landing Capacity', 'No New Event'])
    expect(arms?.weapons).toMatchObject([
      { name: 'Light Laser', count: '2', facts: [{ label: 'Firepower', value: '8' }] },
    ])
    const hold = cargoOf(cards)
    expect(hold && loadsOf(hold)).toMatchObject({
      loads: [
        { label: 'Passengers', left: '' },
        { label: 'Weight Capacity', left: '18 T' },
      ],
      rest: [{ label: 'Length', text: '24.0 m' }],
    })
  })

  it('stays away when a bar can not be read or the page is another one', () => {
    expect(read(cockpit.replace('value="60"', 'value="unknown"'))).toBeNull()
    expect(read(frame('', card('Party', '<table></table>')))).toBeNull()
    expect(read(cockpit.replace('class="cockpit_info_area"', 'class="other"'))).toBeNull()
    expect(bindCockpit(page('<div id="column"><div class="other"></div></div>'))).toBeNull()
  })

  it('marks a low hull and no other bar', () => {
    const view = mount(CockpitScreen, { props: { model: known(cockpit) } })
    expect(view.findAll('.gauge:is(.hurt, .grave) .gauge-name').map((name) => name.text())).toEqual(
      ['Hull'],
    )
    expect(view.get('[aria-label="Hull"]').attributes()).toMatchObject({
      'aria-valuenow': '60',
      'aria-valuemax': '220',
    })
  })

  it('tells what the ship can do from the news about it', () => {
    const view = mount(CockpitScreen, { props: { model: known(cockpit) } })
    expect(view.findAll('.traits li').map((trait) => trait.text())).toEqual(['Landing Capacity'])
    expect(view.get('.news').text()).toBe('No New Event')
    expect(view.get('.news').attributes('href')).toMatch(/\/events$/)
    expect(view.get('.news').classes()).not.toContain('fresh')
    const lit = known(cockpit.replace('title="No New Event"', 'title="3 New Events"'))
    expect(
      mount(CockpitScreen, { props: { model: lit } })
        .get('.news')
        .classes(),
    ).toContain('fresh')
  })

  it('lines the weapons up and says where the page states no figure', () => {
    const twin = weapons
      .replaceAll('Light Laser', 'Tow Beam')
      .replace('Firepower: 8', 'Optimum Range: 1')
    const view = mount(CockpitScreen, { props: { model: known(cockpit) } })
    expect(view.get('.arms ul').classes()).toContain('sole')
    const row = /<tr>.*<\/tr>/su.exec(twin)?.[0] ?? ''
    const pair = weapons.replace('</tbody>', row + '</tbody>')
    const both = mount(CockpitScreen, { props: { model: known(cockpit.replace(weapons, pair)) } })
    expect(both.get('.arms ul').classes()).not.toContain('sole')
    expect(both.findAll('.arms-heads span').map((head) => head.text())).toEqual([
      'Firepower',
      'Optimum range',
    ])
    const figures = both.findAll('.weapon').map((weapon) => ({
      name: weapon.get('h3').text(),
      cells: weapon.findAll('.readout dd').map((cell) => cell.text()),
    }))
    expect(figures).toEqual([
      { name: 'Light Laser ×, 2', cells: ['8', '–not stated'] },
      { name: 'Tow Beam ×, 2', cells: ['–not stated', '1'] },
    ])
  })

  it('passes on what the game answers', () => {
    const column = page(cockpit)
    const binding = bindCockpit(column)
    expect(binding?.also).toHaveLength(1)
    node('#flashmsgArea').innerHTML = '<div class="flash-msg flash-red">No such place.</div>'
    expect(binding?.read()).toMatchObject({ notice: { text: 'No such place.', warning: true } })
  })
})

const tile = (x: number, y: number, more = '') =>
  `<div ${more} style="background-image: url(/sign.gif); position: absolute; left: ${x * 20}px; top: ${y * 20}px; width: 20px; height: 20px;"></div>`
const field = `<h2 class="fancy">Meadow Terrain at 8, 3</h2>
  <div class="drawmap" style="width: 440px; height: 440px;" data-fullsize="440" data-squaresize="20" data-layer="0">
    <div style="background-image: url(/meadow.gif); background-repeat: repeat; position: absolute; left: 0px; top: 0px; width: 440px; height: 440px;"></div>
    <div class="drawMapScannerIcons">${tile(4, 10)}</div>
    <div class="drawMapPath">${tile(5, 10, 'class="drawMapTargetHalo"')}${tile(6, 11, 'class="drawMapTargetHalo"')}</div>
    ${tile(4, 10, 'class="drawMapTargetHalo"')}</div>`
const below = (html: string) =>
  html
    .replace(
      way,
      `<div class="tableheader">Ground Travel to (6, 11)<br><span data-minutes="12"
        data-seconds="28">12 Minutes 28 Seconds</span></div>`,
    )
    .replace('Atmosphere: (8, 3)', 'Surface: (8, 3)<br>Ground: (4, 10)')

describe('A ship that travels on the ground', () => {
  it('says the way before the time, which has a line of its own there', () => {
    const model = known(below(frame(field, stats + cargo)))
    expect(model.voyage).toEqual({
      text: 'Ground Travel to (6, 11)',
      time: '12 Minutes 28 Seconds',
      destination: '',
    })
    expect(model.notes).toEqual([])
    expect(model.spots.at(-1)).toMatchObject({ label: 'Ground', at: '4, 10' })
  })

  it('shows the map of the ground with the ship and its way', () => {
    const model = known(below(frame(field, stats + cargo)))
    expect(model.unseen).toBe(false)
    if (model.sight?.kind !== 'ground') throw new Error('No ground')
    expect(model.sight.title).toBe('Meadow Terrain at 8, 3')
    expect(model.sight.map).toMatchObject({
      columns: 22,
      rows: 22,
      here: { x: 4, y: 10 },
      path: [
        { x: 5, y: 10 },
        { x: 6, y: 11 },
      ],
    })
    const view = mount(CockpitScreen, { props: { model } })
    expect(view.get('h2').text()).toBe('Ground Travel to (6, 11)')
    expect(view.text()).not.toContain('on the original page')
  })

  it('takes no other map for the ground', () => {
    const model = known(
      below(frame(field.replace('data-layer="0"', 'data-layer="2"'), stats + cargo)),
    )
    expect(model.sight).toBeNull()
    expect(model.unseen).toBe(true)
  })

  it('takes a square of the map into the plan only for the ground that the ship stands on', () => {
    const { model, planner: form } = plan(
      below(planner).replace('class="hidden_atmos" style="display: none;"', 'class="hidden_atmos"'),
    )
    const level = (name: string, value: string) => {
      node<HTMLInputElement>(`[name="${name}"]`).value = value
    }
    const now = () => footing(model.spots, draftOf(form), form)
    // The plan of the page is 3, 6. The ship is at 8, 3.
    expect(now()).toBeNull()
    level('surfX', '8')
    level('surfY', '3')
    now()?.x.choose('12')
    now()?.y.choose('7')
    expect(node<HTMLInputElement>('[name="groundX"]').value).toBe('12')
    expect(node<HTMLInputElement>('[name="groundY"]').value).toBe('7')
    level('sysX', '9')
    node<HTMLSelectElement>('#planetSelector').selectedIndex = 0
    expect(now()).toBeNull()
  })

  it('takes no square while the plan is for another kind of travel', () => {
    const { model, planner: form } = plan(below(planner))
    node<HTMLInputElement>('[name="surfX"]').value = '8'
    node<HTMLInputElement>('[name="surfY"]').value = '3'
    expect(footing(model.spots, draftOf(form), form)).toBeNull()
  })
})

describe('Travel Planner', () => {
  it('reads the lines that this kind of travel has, and the views of the map', () => {
    const { model, planner: form } = plan()
    expect(model.title).toBe('Travel Planner')
    expect(form.title).toBe('Plan Directed Travel')
    expect(form.levels.map(({ depth, label, name }) => [depth, label, name])).toEqual([
      ['sector', 'Sector', 'Lantern Reach'],
      ['system', 'System', 'Aster'],
      ['planet', 'Planet / System Position', 'Farwater'],
      ['surface', 'Planet Surface', ''],
    ])
    expect(form.views.map(({ label }) => label)).toEqual([
      'View Galaxy',
      'View Sector',
      'View System',
      'View Planet',
      'View Surface',
    ])
    expect(form.settings).toMatchObject([
      { title: 'Hyperspace Exit Stasis', note: 'It counts for the whole party.' },
    ])
    expect(form.busy).toBe(false)
  })

  it('takes a name only while the coordinates still belong to it', () => {
    const { planner: form } = plan()
    expect(
      targetOf(draftOf(form)).map(({ label, name, at: square }) => [label, name, square]),
    ).toEqual([
      ['System', 'Aster', '4, -120'],
      ['Planet', 'Farwater', '7, 9'],
      ['Surface', '', '3, 6'],
    ])
    node<HTMLInputElement>('[name="sysX"]').value = '8'
    expect(targetOf(draftOf(form))[1]).toMatchObject({ name: '', at: '8, 9' })
  })

  it('says what is missing and what the browser would hold back', () => {
    const { planner: form } = plan()
    expect(draftOf(form).gaps).toEqual([])
    node<HTMLInputElement>('[name="surfX"]').value = '44'
    node<HTMLInputElement>('[name="surfY"]').value = ''
    // The form also sends its hidden field, so a wrong value there counts too.
    node<HTMLInputElement>('[name="groundX"]').value = '99'
    expect(draftOf(form).gaps.map(({ words, stops }) => [words, stops])).toEqual([
      ['Planet Surface X goes from 0 to 30.', true],
      ['Planet Surface Y is empty.', false],
      ['Ground Position X goes from 0 to 21.', true],
    ])
  })

  it('finds the ship and the plan on the map of their planet only', () => {
    const { model, planner: form } = plan()
    if (model.sight?.kind !== 'map') throw new Error('No map')
    const { chart } = model.sight
    expect(chart).toMatchObject({
      title: 'Planet: Farwater',
      columns: 10,
      rows: 10,
      reach: 'M175 25H250',
    })
    expect(chart.tiles).toHaveLength(11)
    expect(chart.tiles.at(-1)).toMatchObject({ layer: 'sign', x: 8, y: 3, width: 1 })
    expect(hereOn(chart, model.spots)).toEqual({ x: 8, y: 3 })
    expect(goalOn(chart, draftOf(form))).toEqual({ x: 3, y: 6 })
    const other = { ...chart, title: 'System: Aster' }
    expect(hereOn(other, model.spots)).toBeNull()
    expect(goalOn(other, draftOf(form))).toBeNull()
  })

  it('shows no map that it can not read, and says where it is', () => {
    const model = known(planner.replace('data-squaresize="25"', ''))
    expect(model.sight).toBeNull()
    expect(model.unseen).toBe(true)
    expect(mount(CockpitScreen, { props: { model } }).text()).toContain(
      'This map is on the original page.',
    )
  })

  it('stays away from a form with a field that it does not know', () => {
    expect(read(planner.replace('<center>', '<center><input type="text" name="speed">'))).toBeNull()
    expect(read(planner.replace('name="galX"', 'name="warp"'))).toBeNull()
  })

  it('hands one choice to the original with one round of events', async () => {
    const { model } = plan()
    const heard: string[] = []
    for (const type of ['input', 'change', 'click', 'submit'])
      node('form').addEventListener(type, (event) => {
        event.preventDefault()
        if (event.target instanceof HTMLElement)
          heard.push(`${type} ${event.target.getAttribute('name') ?? event.target.id}`.trim())
      })
    const view = mount(CockpitScreen, { props: { model } })
    await view.get('.edge-x .key[title$=" 5"]').trigger('click')
    expect(heard.splice(0)).toEqual(['input surfX', 'change surfX'])
    expect(node<HTMLInputElement>('[name="surfX"]').value).toBe('5')
    expect(view.get('.target').text()).toContain('5, 6')
    await view.get('.travel .key:last-child').trigger('click')
    expect(heard.splice(0)).toEqual(['input travelClass', 'change travelClass'])
    const field = view.get<HTMLInputElement>('input[aria-label="Planet Surface Y"]')
    field.element.value = '2'
    await field.trigger('input')
    expect(heard.splice(0)).toEqual(['input surfY'])
    await field.trigger('change')
    expect(heard.splice(0)).toEqual(['change surfY'])
  })

  it('lights the key for a full plan, dims it for an open one and stops a wrong one', async () => {
    const { model } = plan()
    const submit = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    node('form').addEventListener('submit', submit)
    const view = mount(CockpitScreen, { props: { model } })
    const key = () => view.get<HTMLButtonElement>('.keys button')
    const type = (value: string) => view.get('input[aria-label="Planet Surface X"]').setValue(value)
    expect(key().classes()).toContain('primary')
    await key().trigger('click')
    expect(submit).toHaveBeenCalledOnce()
    await type('')
    expect(key().classes()).toContain('secondary')
    expect(key().element.disabled).toBe(false)
    expect(view.get('.gaps').text()).toBe('Planet Surface X is empty.')
    await type('31')
    expect(key().element.disabled).toBe(true)
  })

  it('changes the stasis once, on its own list', async () => {
    const { model } = plan()
    const change = vi.fn<() => void>()
    node('.ui-ajax-selectbox').addEventListener('change', change)
    const view = mount(CockpitScreen, { props: { model } })
    await view.get('.setting select').setValue('1')
    expect(change).toHaveBeenCalledOnce()
    expect(node<HTMLSelectElement>('.ui-ajax-selectbox').value).toBe('1')
  })
})
