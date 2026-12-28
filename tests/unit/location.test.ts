import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bindLocation } from '../../src/adapters/location'
import LocationScreen from '../../src/features/location/LocationScreen.vue'
import {
  matching,
  roomTowards,
  sideOf,
  toneOf,
  wayTo,
  type LocationModel,
  type Passage,
  type Room,
} from '../../src/features/location/model'

const door = (side: string, open = true) =>
  `<img class="door ${side}" alt="Door" src="/rooms/${open ? 'hOpenDoor' : 'hDoor'}.gif">`
const you = '<img class="you_are_here" alt="You Are Here">'
const step = (id: number, near = false) =>
  `<div class="clickable ${near ? `roomoverlay clickable_room_${id}` : 'subtleroomoverlay'} ui-auto-room-movement"
    data-dest-room="${id}" data-garrison="" data-current-container="1" ${near ? 'data-instant="1"' : ''}></div>`
const use = (name: string) => `<img class="roomtypeoverlay" alt="${name} Overlay">`
const tile = (id: number, column: number, row: number, content: string) =>
  `<div class="room" id="room_${id}" style="left: ${83 + column * 54}px; top: ${42 + row * 54}px;
    width: 50px; height: 50px"><img class="floorimg roomimg" alt="Room">${content}</div>`

// Rooms: 1 Cockpit – 2 – 3 Infantry Bay. 4 Entrance is below 2, and 5 is behind a closed door.
const tiles = [
  tile(1, 0, 0, use('Cockpit') + door('east') + you),
  tile(2, 1, 0, door('west') + door('east') + door('south') + step(2, true)),
  tile(3, 2, 0, use('Infantry Bay') + door('west') + step(3)),
  tile(4, 1, 1, use('Entrance/Exit') + door('north') + door('east', false) + step(4)),
  tile(5, 2, 1, door('west', false) + step(5)),
].join('')

const mark = (id: string, now: string) => `<span class="icons-topright">
  <span class="iffWrap" data-entityuid="${id}"><img class="iffIcon" title="${now}">
  <span style="display: none">${['Friend', 'Friend: Cyan', 'Enemy', 'Neutral: Plum']
    .map((title) => `<img class="changeIFF" title="${title}">`)
    .join('')}</span></span></span>`
const person = (id: string, name: string, more = '', owner = '') => `
  <tr class="visionSummary hidden"><td id="vsb_${id}" class="tablecell" colspan="3"><table><tbody>
    <tr><td rowspan="4"><a class="ui-ajax-call" data-ajax-method="showFitout"><img class="blockImage"></a></td>
      <th colspan="2">${name} ${mark(id, 'Friend')}</th></tr>
    <tr><td><a href="/rules/?Races&ID=1">Human</a> <a href="/rules/?Jobs">Medic</a><br>Range: 0</td>
      <td><input type="hidden" name="action" value="Scanner">${more}</td></tr>
    <tr><td colspan="2">${owner}</td></tr>
    <tr><td colspan="2"><hp-bar3><coloured-status-bar3 value="17" value-max="62" tooltip-prefix="HP">
      17 / 62</coloured-status-bar3></hp-bar3></td></tr></tbody></table></td></tr>`
const group = (name: string) => `<tr class="visionSummaryHeader tableheader">
  <td class="clickable">+</td><td><img title="Squad"></td><th>${name}</th></tr>`
const title = (name: string) => `<div class="tableheader"><strong>${name}</strong></div>`

const talk = '<a href="/members/position/?action=Speech"><input type="button" value="Talk"></a>'
const kick = '<input type="submit" name="subaction_10" value="Kick Passenger">'
const people = `${title('Visible on this entity')}<table><tbody>${group('Passengers (2/9)')}
    ${person('1', 'Ilen Marsh')}
    ${person('10', '<a href="/members/inventory2/jump.php?entity=10">Tamsin Roe</a>', kick + talk, 'Owner: <a href="/profiles/?c=1">Ilen Marsh</a>')}
  </tbody></table>${title('Visible in this room')}<table><tbody>
    ${group("Ilen Marsh's party (1 Character)")}${person('1', 'Ilen Marsh')}</tbody></table>`

const goal = (id: number, name: string, prefix = '') =>
  `<a class="ui-auto-room-movement" data-dest-room="${id}"><input type="button" value="${prefix}${name}"></a>`
const page = `<div class="cockpit_layout">
  <div id="cockpit_nav_bar" class="cockpit_nav_bar">
    <div class="expander hoveractivate"><div><input type="button" value="Travel ▼"></div>
      <div class="tableheader expandhidden">${goal(4, 'Entrance/Exit', 'Move to ')}
        <a href="/members/cockpit/"><input type="button" value="Ship Controls"></a></div></div>
    <div class="expander hoveractivate"><div><input type="button" value="Actions ▼"></div>
      <div class="tableheader expandhidden"><a href="/members/locks/"><input type="button" value="Locks"></a></div></div></div>
  <div id="itemsFitoutContainer">Weight: 24 kg</div>
  <div id="cockpit_party_info"><img title="Party Size"> 1 + 1 </div>
  <div id="subviews" class="cockpit_subviews tableheader">
    <a href="/members/cockpit/"><input type="button" value="Ship Controls"></a>
    <div class="move_to"><div class="move_to_header">Move To Room:</div>
      <div class="move_to_links">${goal(4, 'Entrance/Exit')}${goal(3, 'Infantry Bay')}</div></div></div>
  <form id="pv_form"><div id="room_map">
    <div id="tab_map"><div class="roommap"><div class="roommapfloor">Floor: Base</div>${tiles}</div></div>
    <div id="tab_desc" class="hidden"><div class="room_map_description">No description set.</div>
      <input type="button" value="Edit"></div>
    <div class="room_map_container_entity">
      <div><a href="/members/inventory2/jump.php?entity=2"><img alt="Gunship Quiet Ember"></a></div>
      <div><img alt="Cockpit"><br><strong>Cockpit</strong></div>
      <div id="room_map_compass"><a class="compass compass_east ui-auto-room-movement"
        data-dest-room="2" data-instant="1"></a><a class="compass_center" href="/members/cockpit/">C</a></div>
    </div></div>
    <div id="vision_summary" class="vision_summary">${people}</div></form></div>`

function columnOf(markup: string): HTMLElement {
  document.body.innerHTML = `<div id="column">${markup}</div>`
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  // Keeps jsdom from navigating.
  column.addEventListener('click', (event) => event.preventDefault())
  return column
}
const tryRead = (markup: string) => bindLocation(columnOf(markup))?.read() ?? null
function read(markup = page): LocationModel {
  const model = tryRead(markup) as LocationModel | null
  if (!model) throw new Error('The page was not read')
  return model
}
function clicks(selector: string) {
  const pressed = vi.fn()
  document.querySelector(selector)?.addEventListener('click', pressed)
  return pressed
}
const named = (model: LocationModel, name: string) => {
  const room = model.rooms.find((each) => each.name === name)
  if (!room) throw new Error('No room ' + name)
  return room
}

afterEach(() => document.body.replaceChildren())

describe('the page of a craft with rooms', () => {
  it('puts every room where the map has it', () => {
    const model = read()
    expect([model.columns, model.rows, model.floor]).toEqual([3, 2, 'Floor: Base'])
    expect(
      model.rooms.map(({ name, column, row, here, near }) => [name, column, row, here, near]),
    ).toEqual([
      ['Cockpit', 0, 0, true, false],
      ['', 1, 0, false, true],
      ['Infantry Bay', 2, 0, false, false],
      ['Entrance/Exit', 1, 1, false, false],
      ['', 2, 1, false, false],
    ])
    expect(model.passages.map(({ open }) => open)).toEqual([true, true, true, false])
  })

  it('tells the room, the craft and the party in the words of the page', () => {
    const model = read()
    expect(model).toMatchObject({
      here: { name: 'Cockpit', about: '' },
      craft: { name: 'Gunship Quiet Ember' },
      party: '1 + 1',
      notes: [],
    })
    expect(model.actions.map(({ label }) => label)).toEqual(['Ship Controls'])
    expect(read(page.replace('No description set.', 'Three seats and a kettle.')).here.about).toBe(
      'Three seats and a kettle.',
    )
    // The worn gear belongs to the Equipment screen.
    expect(JSON.stringify(model)).not.toContain('24 kg')
  })

  it('walks with one press on the room, the arrow or the name of the page', () => {
    const model = read()
    const tilePress = clicks('#room_3 .clickable')
    const arrow = clicks('.compass_east')
    const link = clicks('.move_to_links input')
    named(model, 'Infantry Bay').walk()
    expect([tilePress, arrow, link].map((each) => each.mock.calls.length)).toEqual([1, 0, 0])
    model.ways[0]?.walk()
    model.goals[0]?.walk()
    expect([tilePress, arrow, link].map((each) => each.mock.calls.length)).toEqual([1, 1, 1])
    named(model, 'Cockpit').walk()
    expect(tilePress).toHaveBeenCalledOnce()
  })

  it('does nothing through a room that is no longer on the page', () => {
    const room = named(read(), 'Infantry Bay')
    const pressed = clicks('#room_3 .clickable')
    document.querySelector('#room_3')?.remove()
    room.walk()
    expect(pressed).not.toHaveBeenCalled()
  })

  it('keeps the menus without the rooms that the plan has already', () => {
    const labels = read().nav?.flatMap(({ links }) => links.map(({ label }) => label))
    expect(labels).toContain('Locks')
    expect(labels).not.toContain('Move to Entrance/Exit')
  })

  it('names a direction with several rooms and leaves the choice to the plan', () => {
    const fork = '<a class="js-compass-arrow" data-direction="south"></a><a class="compass_center"'
    expect(read(page.replace('<a class="compass_center"', fork)).forks).toEqual(['south'])
  })
})

describe('who is here', () => {
  const crew = (model: LocationModel) => model.lists[0]?.groups[0]?.sights ?? []

  it('is read from the folded lists', () => {
    const model = read()
    expect(
      model.lists.map(({ title: name, groups }) => [
        name,
        ...groups.map((each) => [each.name, each.count, each.sights.length, each.unread]),
      ]),
    ).toEqual([
      ['Visible on this entity', ['Passengers', '2/9', 2, 0]],
      ['Visible in this room', ["Ilen Marsh's party", '1 Character', 1, 0]],
    ])
    expect(crew(model)[1]).toMatchObject({
      name: 'Tamsin Roe',
      kind: 'Human Medic',
      facts: [
        { label: 'Range', value: '0', href: '' },
        { label: 'Owner', value: 'Ilen Marsh' },
      ],
      meters: [{ label: 'HP', text: '17 / 62' }],
      mark: { label: 'Friend', stance: 'friend', shade: '' },
    })
    expect(crew(model)[1]?.href).toContain('entity=10')
    expect(crew(model)[0]).toMatchObject({ name: 'Ilen Marsh', href: '', actions: [] })
  })

  it('has the key that sends someone away last, and presses the page once', () => {
    const [talking, kicking] = crew(read())[1]?.actions ?? []
    expect(talking).toMatchObject({ label: 'Talk', grave: false })
    expect(talking?.href).toContain('action=Speech')
    expect(kicking).toMatchObject({ label: 'Kick Passenger', grave: true, href: '' })
    const pressed = clicks('input[value="Kick Passenger"]')
    kicking?.press()
    expect(pressed).toHaveBeenCalledOnce()
  })

  it('changes a mark through the picture of the page', () => {
    const choice = crew(read())[1]?.marks.find(({ label }) => label === 'Neutral: Plum')
    expect(choice).toMatchObject({ stance: 'neutral', shade: 'plum' })
    const pressed = clicks('#vsb_10 .changeIFF[title="Neutral: Plum"]')
    choice?.press()
    expect(pressed).toHaveBeenCalledOnce()
  })

  it('counts a row of another shape and says nothing where the page lists nobody', () => {
    const odd = '<tr class="visionSummary hidden"><td>Something new</td></tr>'
    const some = read(page.replace(group('Passengers (2/9)'), group('Passengers (3/9)') + odd))
    expect(some.lists[0]?.groups[0]).toMatchObject({ count: '3/9', unread: 1 })
    expect(crew(some)).toHaveLength(2)
    expect(read(page.replace(people, title('Visible in this room'))).lists).toEqual([])
    expect(
      read(page.replace(people, title('Visible in this room') + '<p>Too dark to see.</p>')).lists,
    ).toMatchObject([{ notes: ['Too dark to see.'], groups: [] }])
  })
})

describe('a page that Room Travel does not know', () => {
  it.each([
    ['without a map', page.replace('class="roommap"', 'class="chart"')],
    ['with two maps', page.replace('id="tab_desc"', '><div class="roommap"></div')],
    ['without the player', page.replace(you, '')],
    ['with the player in two rooms', page.replace(step(3), you)],
    ['without the name of the room', page.replace('<strong>Cockpit</strong>', '')],
    ['with rooms off the grid', page.replace('left: 191px; top: 42px', 'left: 170px; top: 42px')],
    ['with rooms of two sizes', page.replace('width: 50px', 'width: 104px')],
    ['with a room that leads elsewhere', page.replace(step(3), step(5))],
  ])('stays original %s', (_name, markup) => {
    expect(markup).not.toBe(page)
    expect(tryRead(markup)).toBeNull()
  })
})

describe('the plan', () => {
  const room = (key: number, column: number, row: number): Room => ({
    key,
    column,
    row,
    name: '',
    here: false,
    near: false,
    enabled: true,
    walk: () => undefined,
  })
  const passage = (a: number, b: number, open = true): Passage => ({ id: `${a}-${b}`, a, b, open })

  it('finds the way through the fewest doors and prefers the open ones', () => {
    const ring = [passage(1, 2), passage(2, 3), passage(3, 4), passage(1, 4, false)]
    expect(wayTo(ring, 1, 4)).toEqual([1, 2, 3, 4])
    expect(wayTo([passage(1, 4, false)], 1, 4)).toEqual([1, 4])
    expect(wayTo(ring, 1, 9)).toEqual([])
    expect(wayTo(ring, 1, 1)).toEqual([1])
  })

  it('moves the arrow keys to the nearest room in that direction', () => {
    const [a, b, c] = [room(1, 0, 0), room(2, 1, 0), room(3, 2, 2)]
    expect(roomTowards([a, b, c], a, 'east')).toBe(b)
    expect(roomTowards([a, b, c], b, 'south')).toBe(c)
    expect(roomTowards([a, b, c], a, 'west')).toBeUndefined()
    expect([sideOf(a, b), sideOf(b, a), sideOf(a, c)]).toEqual(['east', 'west', null])
  })
})

describe('the bars', () => {
  it('warn about lost health or hull, but not about an empty shield', () => {
    expect([100, 61, 60, 26, 25, 0].map((percent) => toneOf('HP', percent))).toEqual([
      '',
      '',
      'hurt',
      'hurt',
      'grave',
      'grave',
    ])
    expect([toneOf('Hull', 10), toneOf('', 10), toneOf('Shield', 0)]).toEqual([
      'grave',
      'grave',
      'charge',
    ])
  })
})

describe('the screen', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined
        disconnect = () => undefined
      },
    )
    // jsdom has no layout, and the plan is only drawn once it has a width.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(760)
    vi.spyOn(window, 'matchMedia').mockReturnValue(window.matchMedia('not all'))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  const draw = async (model: LocationModel) => {
    const screen = mount(LocationScreen, { props: { model }, attachTo: document.body })
    await screen.vm.$nextTick()
    return screen
  }

  it('tells each room with its place, and walks once', async () => {
    const screen = await draw(read())
    const labels = screen.findAll('.tile').map((each) => each.attributes('aria-label'))
    expect(labels).toEqual([
      'Cockpit, you are here',
      'Unnamed room, east',
      'Infantry Bay, 2 doorways',
      'Entrance/Exit, 2 doorways',
      'Unnamed room, 3 doorways',
    ])
    const pressed = clicks('#room_3 .clickable')
    await screen.findAll('.tile')[2]?.trigger('click')
    await screen.findAll('.tile')[0]?.trigger('click')
    expect(pressed).toHaveBeenCalledOnce()
    screen.unmount()
  })

  it('lights the way and names the room under attention', async () => {
    const screen = await draw(read())
    await screen.findAll('.goal')[0]?.trigger('pointerenter')
    expect(screen.findAll('.door.way')).toHaveLength(2)
    expect(screen.get('.plan-foot').text()).toContain('Entrance/Exit')
    await screen.findAll('.goal')[0]?.trigger('pointerleave')
    expect(screen.findAll('.door.way')).toHaveLength(0)
    screen.unmount()
  })

  it('does not take the second half of a double click for another step', async () => {
    const model = read()
    const walk = vi.fn()
    const ways = model.ways.map((way) => Object.assign({}, way, { walk }))
    const screen = await draw({ ...model, ways })
    await screen.setProps({ model: { ...model, ways, here: { ...model.here, key: 99 } } })
    const key = screen.get('[data-side="east"]')
    await key.trigger('click', { detail: 2 })
    expect(walk).not.toHaveBeenCalled()
    await key.trigger('click', { detail: 1 })
    expect(walk).toHaveBeenCalledOnce()
    screen.unmount()
  })

  it('searches a crowd by name, race or owner', () => {
    const sights = read().lists[0]?.groups[0]?.sights ?? []
    expect(matching(sights, 'tamsin').map(({ name }) => name)).toEqual(['Tamsin Roe'])
    expect(matching(sights, 'marsh medic')).toHaveLength(2)
    expect(matching(sights, 'nobody')).toEqual([])
  })
})
