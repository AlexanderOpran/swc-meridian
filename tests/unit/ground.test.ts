import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindGround } from '../../src/adapters/ground'
import { Fight, type Palette } from '../../src/features/ground/fight'
import GroundMap from '../../src/features/ground/GroundMap.vue'
import WalkForm from '../../src/features/ground/WalkForm.vue'
import {
  byThreat,
  fightLines,
  outline,
  rangeOf,
  reading,
  type GroundModel,
} from '../../src/features/ground/model'

const seat = (x: number, y: number, width = 1) =>
  `position:absolute; left:${x * 20}px; top:${y * 20}px; width:${width * 20}px; height:20px;`
const icon = (x: number, y: number, name: string) =>
  `<div style="background-image:url(https://images.swcombine.com//client/scanners/${name}); ${seat(x, y)}"></div>`
const shots = [{ from: { x: 2, y: 3 }, to: { x: 5, y: 7 } }]
const combat = (
  lasers: unknown = shots,
  bursts: unknown = [
    { x: 2, y: 3 },
    { x: 90, y: 1 },
  ],
) =>
  `<div class="drawMapCombatLayer" data-lasers='${JSON.stringify(lasers)}'
    data-explosions='${JSON.stringify(bursts)}'></div>`

const map = (layer = '', more = '') => `<div class="drawmap" data-squaresize="20"
  style="width:200px; height:200px; position:relative">
  <div style="background-image:url(https://images.swcombine.com//galaxy/plain.gif)"></div>
  <div class="drawMapScannerIcons">${icon(2, 3, 'character/Multi_Green.svg')}
    ${icon(5, 7, 'creature/Red.gif')}${icon(1, 3, 'ship/Gunboats_Purple.gif')}${more}</div>
  <div class="drawMapSensors"><div class="semitrans fogSemiTrans hidden" style="${seat(0, 0, 10)}"></div>
    <img class="semitrans sensorSemiTrans" alt="" style="${seat(1, 3, 3)}">
    <svg class="sensorSemiTrans"><path d="M0 0"></path></svg></div>
  <div class="drawMapTargetHalo" style="background-image:url(/halo.png); ${seat(2, 3)}"></div>
  ${layer}<a class="map-size-cog"></a></div>`

const form = (more = '') => `<div class="cockpit_card"><div class="cockpit_card_header">Ground
  Travel</div>You can walk.<br><br>Click on the map below.<br><br><table><tr><th>Destination:</th>
  <td><input type="number" name="groundX" min="0" max="9" value="0">
    <input type="number" name="groundY" min="0" max="9" value="0">${more}</td></tr>
  <tr><td><input type="submit" name="subaction" value="Go">
    <input type="hidden" name="action" value="Travel"></td></tr></table></div>`

const contact = (id: string, name: string, mark: string, at: string, foot = '') => `
  <tr class="visionSummary hidden"><td colspan="3"><table><tbody>
    <tr><td rowspan="4"><img class="blockImage" alt=""></td><th>${name}<span class="icons-topright">
      <span class="iffWrap" data-entityuid="${id}"><img class="iffIcon" title="${mark}"></span>
      <img title="AI: Idle"></span></th></tr>
    <tr><td><a href="/rules/?ID=1">Hound</a> at (${at})<br>Range: 5</td><td>${foot}</td></tr>
    <tr><td><hull-bar3><coloured-status-bar3 value="40" value-max="80" tooltip-prefix="Hull">
      <div>40 / 80</div></coloured-status-bar3></hull-bar3></td></tr></tbody></table></td></tr>`
const group = (name: string, at: string, rows: string) =>
  `<tr class="visionSummaryHeader" data-pos="[[${at}]]"><td>+</td><td></td><th>${name}</th></tr>${rows}`
const attack = `<a href="/members/position/index.php?action=Ground+Attack&amp;targets[]=11:4"><input
  type="button" value="Attack"></a>`
const vision = `<div id="vision_summary"><div class="combat_reports">
    <a href="/members/events/single-combat-report.php?reportID=4"><div class="message">Battle Report -
      Year 31 Day 4, 10:00:00</div><div class="position">(2, 3) to (5, 7)</div></a></div>
  <div class="tableheader"><strong>Visible at your location</strong></div>
  <table><tbody>${group('Party (1 Character)', '2,3', contact('1:1', 'Ilen', 'Friend', '2, 3'))}</tbody></table>
  <div class="tableheader"><strong>Visible at range</strong></div>
  <table><tbody>${group('Skiff (1 Ship)', '1,3', contact('2:9', 'Skiff', 'Neutral', '1, 3'))}
    ${group('Pack (1 Creature)', '5,7', contact('11:4', 'Hound', 'Enemy', '5, 7', attack))}</tbody></table></div>`

function page(board: string, side: string, main = '') {
  document.body.innerHTML = `<div id="column"><div id="flashmsgArea"></div>
    <div class="cockpit_layout"><div class="cockpit_nav_bar">
        <div><a href="/members/position/index.php?action=Scanner"><input type="button" value="Scanner"></a></div>
        <div><div><input type="button" value="Weapons ▼"></div><div class="expandhidden">
          <a href="/members/position/weapons/index.php"><input type="button" value="Weapons Targeting"></a></div></div></div>
      <div class="cockpit_info_area"><div id="cockpit_party_info"><img alt=""> 1 + 1</div>
        <div class="protection_summary"><span class="protection_header">Environmental Status</span>
          <span class="success protection_category">Safe</span></div></div>
      <div class="cockpit_main_data"><form id="pv_form" action="/members/position/index.php">
        <div class="cockpit_twin_left">${board}</div><div class="cockpit_twin_right">${side}</div>
        ${main}</form></div></div></div>`
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return bindGround(column)?.read() as GroundModel | null | undefined
}
function known(model: GroundModel | null | undefined): GroundModel {
  if (!model) throw new Error('The page was not read')
  return model
}
const field = (name: string) => {
  const input = document.querySelector<HTMLInputElement>(`[name="${name}"]`)
  if (!input) throw new Error('No field ' + name)
  return input
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('Ground Travel', () => {
  it('reads the map, whose side everybody is on and what the sensors reach', () => {
    const { map: ground, party, conditions, notes, title } = known(page(map(), form()))
    expect(title).toBe('Ground Travel')
    expect(ground).toMatchObject({ columns: 10, rows: 10, here: { x: 2, y: 3 }, shots: [] })
    expect(ground.contacts.map(({ name, stance, at }) => [name, stance, at.x, at.y])).toEqual([
      ['Friendly characters', 'friend', 2, 3],
      ['Enemy creature', 'enemy', 5, 7],
      ['Neutral ship', 'neutral', 1, 3],
    ])
    expect(ground.seen).toEqual([{ x: 1, y: 3, width: 3, height: 1 }])
    expect(party).toBe('1 + 1')
    expect(conditions).toEqual([{ label: 'Environmental Status', value: 'Safe', good: true }])
    // This line of the page refers to the original map, which the screen replaces.
    expect(notes).toEqual(['You can walk.'])
  })

  it('hands every coordinate to the form at once and presses Go a single time', () => {
    const { walk } = known(page(map(), form()))
    const heard = vi.fn<(event: Event) => void>()
    const sent = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    field('groundX').addEventListener('input', heard)
    document.querySelector('form')?.addEventListener('submit', sent)
    walk?.x.set('5')
    walk?.y.set('7')
    expect([field('groundX').value, field('groundY').value]).toEqual(['5', '7'])
    expect(heard).toHaveBeenCalledOnce()
    expect(sent).not.toHaveBeenCalled()
    expect(walk).toMatchObject({ label: 'Go', enabled: true, x: { min: 0, max: 9, value: '5' } })
    walk?.press()
    expect(sent).toHaveBeenCalledOnce()
  })

  it('leaves the page alone when its map or its form holds something new', () => {
    expect(page(map(), form())).not.toBeNull()
    expect(page(map(), form('<select name="pace"><option>Run</option></select>'))).toBeNull()
    expect(page(map(), form(), '<button type="button">Rest</button>')).toBeNull()
    expect(page(map() + map(), form())).toBeNull()
    expect(page(map().replace('data-squaresize="20"', ''), form())).toBeNull()
    expect(page(map('', icon(2.5, 3, 'ship/Red.gif')), form())).toBeNull()
    expect(page(map(), form().replace('name="groundY"', 'name="depth"'))).toBeNull()
    expect(page('', form())).toBeNull()
  })

  it('shows no picture from another protocol', () => {
    const odd = '<div style="background-image:url(data:image/png,x); left:0; top:0"></div>'
    expect(known(page(map('', odd), form())).map.contacts).toHaveLength(3)
  })
})

describe('the way to the edge', () => {
  function edges(here: { x: number; y: number } | null) {
    const { walk } = known(page(map(), form()))
    if (!walk) throw new Error('No form')
    const press = vi.spyOn(walk, 'press')
    const view = mount(WalkForm, {
      props: { walk, held: { x: '0', y: '0' }, target: { x: 0, y: 0 }, chosen: false, here },
    })
    return { view, press, keys: view.findAll('.edges button') }
  }

  it('picks the square straight ahead and never walks', async () => {
    const { view, press, keys } = edges({ x: 2, y: 3 })
    expect(keys.map((key) => key.attributes('aria-label'))).toEqual([
      'Left edge, 0, 3',
      'Upper edge, 2, 0',
      'Lower edge, 2, 9',
      'Right edge, 9, 3',
    ])
    await Promise.all(keys.map((key) => key.trigger('click')))
    expect(view.emitted('pick')).toEqual([
      [{ x: 0, y: 3 }],
      [{ x: 2, y: 0 }],
      [{ x: 2, y: 9 }],
      [{ x: 9, y: 3 }],
    ])
    expect(press).not.toHaveBeenCalled()
  })

  it('offers no way to the edge where the player stands, or without a known place', () => {
    const { keys } = edges({ x: 0, y: 9 })
    expect(keys.map((key) => key.attributes('disabled') !== undefined)).toEqual([
      true,
      false,
      true,
      false,
    ])
    expect(edges(null).keys).toEqual([])
  })
})

describe('a walk under way', () => {
  const under = (more = '') => `<div class="cockpit_card"><div class="cockpit_card_header">
      Travelling</div>You are walking to 5, 3.
      You will arrive in <span data-minutes="12" data-seconds="40">12 Minutes 40 Seconds</span><br><br>
      You can stop traveling.<br><br><table><tr><th>Cancel Travelling:</th><td>${more}
        <input type="submit" name="subaction" value="Abort">
        <input type="hidden" name="action" value="Travel"></td></tr></table></div>`
  const way = `<div class="drawMapPath">${[2, 3, 4, 5, 5]
    .map((x) => `<div class="drawMapTargetHalo" style="${seat(x, 3)}"></div>`)
    .join('')}</div>`

  it('tells where it leads and how long it takes, in the words of the page', () => {
    const { trip, walk, map: ground, notes, title } = known(page(map(way), under()))
    expect(title).toBe('Ground Travel')
    expect(walk).toBeNull()
    expect(trip).toMatchObject({
      text: 'You are walking to 5, 3',
      joint: 'You will arrive in',
      time: '12 Minutes 40 Seconds',
      to: { x: 5, y: 3 },
      notes: ['You can stop traveling.'],
      label: 'Abort',
      enabled: true,
    })
    expect(notes).toEqual([])
    // The page marks the route like the player's square and lists its end twice.
    expect(ground.here).toEqual({ x: 2, y: 3 })
    expect(ground.path.map(({ x }) => x)).toEqual([2, 3, 4, 5])
  })

  it('stops with one press on the key of the page', () => {
    const { trip } = known(page(map(way), under()))
    const sent = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    document.querySelector('form')?.addEventListener('submit', sent)
    trip?.press()
    expect(sent).toHaveBeenCalledOnce()
  })

  it('stays readable when the time has run out, and steps back from anything unknown', () => {
    const arrived = known(page(map(way), under().replace('12 Minutes 40 Seconds', '')))
    expect(arrived.trip).toMatchObject({ text: 'You are walking to 5, 3', time: '' })
    expect(
      page(map(way), under('<input type="submit" name="subaction" value="Run">')),
    ).toBeUndefined()
    expect(page(map(way), under().replace('value="Travel"', 'value="Ship"'))).toBeUndefined()
  })
})

describe('the scanner', () => {
  it('puts whoever may attack first and says where each group stands', () => {
    const { lists, title, walk, reports } = known(page(map(), vision))
    expect(title).toBe('Scanner')
    expect(walk).toBeNull()
    expect(lists.map((list) => list.title)).toEqual([
      'Visible at range',
      'Visible at your location',
    ])
    expect(lists[0]?.groups.map(({ name, at }) => [name, at])).toEqual([
      ['Pack', { x: 5, y: 7 }],
      ['Skiff', { x: 1, y: 3 }],
    ])
    expect(lists[0]?.groups[0]?.sights[0]).toMatchObject({
      name: 'Hound',
      // The position belongs to the group, and the text of a bar is no fact.
      kind: 'Hound, AI: Idle',
      facts: [{ label: 'Range', value: '5' }],
      meters: [{ label: 'Hull', value: 40, max: 80 }],
      actions: [{ label: 'Attack' }],
    })
    expect(reports).toMatchObject([
      { title: 'Battle Report', when: 'Year 31 Day 4, 10:00:00', place: '2, 3 to 5, 7' },
    ])
  })
})

describe('a fight', () => {
  it('reads who fires at whom and offers the pages for it', () => {
    const { map: ground, calls } = known(page(map(combat()), form()))
    expect(ground.shots).toEqual(shots)
    expect(ground.bursts).toEqual([{ x: 2, y: 3 }])
    expect(calls.map(({ label }) => label)).toEqual(['Weapons Targeting', 'Scanner'])
    expect(fightLines(ground)).toEqual(['Between your square and 5, 7'])
    expect(known(page(map(combat()), vision)).calls.map(({ label }) => label)).toEqual([
      'Weapons Targeting',
    ])
  })

  it.each([
    ['no list', '{}'],
    ['broken', '{"a'],
    ['strange', '[{"from":{"x":"a"}},4,null]'],
  ])('stays calm when the shots are %s', (_, text) => {
    const layer = `<div class="drawMapCombatLayer" data-lasers='${text}'></div>`
    expect(known(page(map(layer), form())).map).toMatchObject({ shots: [], bursts: [] })
  })

  const palette: Palette = {
    own: [1, 2, 3],
    foe: [4, 5, 6],
    other: [7, 8, 9],
    fire: [9, 9, 9],
    core: [255, 255, 255],
    smoke: [0, 0, 0],
    glow: true,
  }
  it('keeps firing without growing, and ends every light it starts', () => {
    const fight = new Fight(
      shots,
      [{ x: 5, y: 7 }],
      () => 'own',
      () => 0.5,
    )
    const loads: number[] = []
    for (let time = 0; time < 40; time += 1 / 60) {
      fight.step(time)
      loads.push(fight.load)
    }
    expect(Math.max(...loads)).toBeGreaterThan(5)
    expect(Math.max(...loads)).toBeLessThan(120)
    expect(Math.min(...loads.slice(600))).toBeLessThan(8)
  })

  it('gives each side its color, also when the other one has walked on', () => {
    const drawn = new Set<string>()
    const light = { addColorStop: (_: number, color: string) => drawn.add(color.slice(0, 9)) }
    const context = new Proxy(
      { createRadialGradient: () => light, createLinearGradient: () => light },
      {
        get: (target, name): unknown => Reflect.get(target, name) ?? (() => undefined),
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D
    const fight = new Fight(
      shots,
      [],
      ({ x }) => (x === 2 ? 'own' : 'other'),
      () => 0.5,
    )
    for (let time = 0; time < 3; time += 1 / 60) {
      fight.step(time)
      fight.draw(context, time, 30, palette)
    }
    expect([...drawn].some((color) => color.startsWith('rgb(1 2 3'))).toBe(true)
    expect([...drawn].some((color) => color.startsWith('rgb(4 5 6'))).toBe(true)
    expect([...drawn].some((color) => color.startsWith('rgb(7 8 9'))).toBe(false)
  })
})

describe('the words of the map', () => {
  it('sorts by danger, then by distance, and counts squares as the game does', () => {
    const { map: ground } = known(page(map('', icon(3, 4, 'creature/Multi_Red.gif')), form()))
    expect(byThreat(ground.contacts, ground.here).map(({ name }) => name)).toEqual([
      'Enemy creatures',
      'Enemy creature',
      'Neutral ship',
      'Friendly characters',
    ])
    expect(rangeOf({ x: 2, y: 3 }, { x: 3, y: 4 })).toBe(1)
    expect(reading(ground, { x: 5, y: 7 })).toBe('Enemy creature, Range 5')
    expect(reading(ground, { x: 2, y: 3 })).toBe('You are here, Friendly characters')
    expect(reading(ground, { x: 9, y: 9 })).toBe('Range 9')
  })

  it('draws one edge around the squares in reach, never between two of them', () => {
    const edges = outline([
      { x: 0, y: 0, width: 2, height: 1 },
      { x: 0, y: 1, width: 1, height: 1 },
    ])
    expect(edges.match(/M/gu)).toHaveLength(8)
    expect(outline([])).toBe('')
  })
})

describe('the lines and numbers of the map', () => {
  const field = {
    columns: 21,
    rows: 21,
    pitch: 20,
    ground: '',
    seen: [],
    contacts: [],
    here: { x: 6, y: 11 },
    path: [
      { x: 6, y: 11 },
      { x: 9, y: 9 },
    ],
    shots: [],
    bursts: [],
  }
  const draw = (goal: { x: number; y: number } | null, lit: { x: number; y: number } | null) =>
    mount(GroundMap, { props: { map: field, goal, still: true, walks: true, lit } })

  it('marks the end of a walk that is under way', () => {
    const view = draw(null, null)
    expect(view.findAll('.course').map((line) => line.attributes('points'))).toEqual([
      '6.5,11.5 9.5,9.5',
    ])
    expect(view.findAll('.goal-here')).toHaveLength(1)
  })

  it('keeps the old way in the background while another goal is chosen', () => {
    const view = draw({ x: 2, y: 4 }, null)
    expect(view.findAll('.course').map((line) => line.attributes('points'))).toEqual([
      '6.5,11.5 9.5,9.5',
      '6.5,11.5 2.5,4.5',
    ])
    expect(view.findAll('.course').map((line) => line.classes('old'))).toEqual([true, false])
    expect(view.findAll('.goal-here')).toHaveLength(2)
  })

  it('leaves out the number beside the lit one', () => {
    const digits = (at: number) =>
      draw(null, { x: at, y: 0 })
        .findAll('.scale-x span')
        .map((number) => number.text())
        .filter(Boolean)
    expect(digits(9)).toEqual(['0', '5', '9', '15', '20'])
    expect(digits(8)).toEqual(['0', '5', '8', '10', '15', '20'])
    expect(digits(10)).toEqual(['0', '5', '10', '15', '20'])
  })
})
