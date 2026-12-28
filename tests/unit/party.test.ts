import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindParty } from '../../src/adapters/party'
import {
  arrange,
  bench,
  everyone,
  matching,
  needsLook,
  reach,
  seatsOf,
  shortBy,
  signs,
  slotWords,
  squad,
  type Member,
  type PartyModel,
} from '../../src/features/party/model'

interface Card {
  uid: string
  name: string
  own?: boolean
  lines?: string
  slots?: string
  corner?: string
  foot?: string
}

const kick = `<a class="ui-ajax-call" data-ajax-method="leaveParty"><input type="button"
  value="Kick from Party" title="Kicks this NPC from your party."></a>`
const add = '<a class="ui-ajax-call"><input type="button" value="Add to Party"></a>'
const human = 'Owner: Ilen Marsh<br>Race: <a href="/rules/?Races">Human</a><br>'
const guard = human + '<a href="/rules/?NPCs">Dock guard</a> Lvl 3<br>'

const meter = (prefix: string, now: number, max: number) =>
  `<coloured-status-bar3 value="${now}" value-max="${max}" tooltip-prefix="${prefix}">
    <div class="csb3-text-overlay" title="${prefix}: ${now} / ${max}">${now} / ${max}</div>
  </coloured-status-bar3>`

const card = ({ uid, name, own, lines = guard, slots = '1', corner = '', foot = '' }: Card) =>
  `<div data-uid="${uid}" class="item_box_wrap partyable_box ${own ? 'in_my_party' : ''}"
    data-filter-iff="${own ? 'friend' : 'neutral'}"><div class="item_box">
    <div class="image_wrap"><a href="/jump/?id=${uid}"><img alt=""></a>
      <span>Slots: ${slots}</span><br></div>
    <div class="desc_wrap"><strong><a href="/jump/?id=${uid}">${name}</a></strong><br>
      ${lines}<hsi-bars3>${meter('HP', 46, 80)}</hsi-bars3></div>
    <div class="check_wrap">${corner}<input type="checkbox" name="entity[]" value="${uid}"></div>
    <div class="action_wrap">${foot}</div></div></div>`

const corner = `<a href="/members/squad/?m[]=10:1"><img title="Party Member"></a>
  <span class="link ui-ajax-call" title="See NPC Fitout"><img title="Partial Items Equipped"></span>`

function page(change: (html: string) => string = (html) => html) {
  document.body.innerHTML = change(`<div id="column"><div id="flashmsgArea"></div>
    <div class="cockpit_layout"><div class="cockpit_main_data"><form><div>
      <span class="ui-box-filter" data-filter="iff"><span class="hidden">
        <label title="Friend"><input type="checkbox" value="friend"> Friend</label>
        <label title="Neutral"><input type="checkbox" value="neutral"> Neutral</label></span></span>
      <div id="partybox"><h2><span class="ui-toggle-checkboxes" title="Click to select all">My
        Party: 2 (9.5 Slot(s) Remaining)</span><span class="subtitle"><span
        class="positionTacticSelector clickable" data-tactic="spread"
        data-overlib-caption="Spread Fire" data-overlib-text="Click to change combat tactics."
        ></span></span></h2><div class="centered_item_boxes">
        ${card({ uid: '10:1', name: 'Rusk Adair', own: true, corner, foot: kick })}
        ${card({ uid: '13:2', name: 'Plumb 12', own: true, lines: 'Owner: Ilen Marsh<br>', slots: '0.5', foot: kick })}
        </div></div>
      <h2>NPCs</h2><div class="centered_item_boxes">
        ${card({ uid: '10:3', name: 'Dara Winslow', lines: guard + 'Follows: Corin Vale<br>', foot: add })}</div>
      <h2>Creatures</h2><div>Nobody else is here.</div>
      <h2>Actions</h2><div class="tablecell">With Selected: <select name="subaction">
        <option value="kick" title="Removes the selected entities from your party. This only works on entities that are already within your party.">Party: Kick from Party</option>
        <option value="tactics_focus" title="Your party will focus on only one target.">Party: Tactics - Focus Fire</option>
        <option value="board" title="Order the selected entities to board.">Command: Board Entity</option>
        <option value="fitout_drop_only" title="Commands the selected NPCs to drop all items.">Fitout: Drop All</option>
        <option value="fitout_pickup_only" title="Commands the selected NPCs to pickup any new items.">Fitout: Pickup Only</option>
      </select><input type="submit" name="useaction" value="Process"></div>
    </div></form></div></div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

function read(column: HTMLElement): PartyModel {
  const model = bindParty(column)?.read()
  if (!model) throw new Error('No model')
  return model as PartyModel
}

function named(model: PartyModel, name: string): Member {
  const member = everyone(model).find((other) => other.name === name)
  if (!member) throw new Error('Nobody is called ' + name)
  return member
}

function find<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector)
  if (!element) throw new Error('Nothing matches ' + selector)
  return element
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('reading the Party page', () => {
  it('reads who is there, how they are and what is free', () => {
    const model = read(page())
    expect(model).toMatchObject({ name: 'My Party', count: 2, free: 9.5, notice: null })
    expect(named(model, 'Rusk Adair')).toMatchObject({
      kind: 'npc',
      slots: 1,
      job: 'Dock guard Lvl 3',
      race: 'Human',
      owner: 'Ilen Marsh',
      side: 'Friend',
      rest: [],
      gauges: [{ label: 'HP', meter: { value: 46, max: 80, text: '46 / 80' } }],
      marks: [
        { words: 'Party Member', control: null },
        { words: 'Partial Items Equipped', note: 'See NPC Fitout', href: '' },
      ],
      acts: [{ role: 'leave', label: 'Kick from Party', note: 'Kicks this NPC from your party.' }],
    })
    expect(named(model, 'Plumb 12')).toMatchObject({ kind: 'droid', slots: 0.5, job: '', race: '' })
    expect(model.near).toMatchObject([
      { name: 'NPCs', members: [{ name: 'Dara Winslow', side: 'Neutral' }], empty: '' },
      { name: 'Creatures', members: [], empty: 'Nobody else is here.', unread: false },
    ])
    // A line of another shape is told as it stands.
    expect(named(model, 'Dara Winslow').rest).toEqual(['Follows: Corin Vale'])
  })

  it('never turns an unread part into an empty or a zero one', () => {
    expect(
      named(read(page((html) => html.replace('Slots: 0.5', 'Slots: few'))), 'Plumb 12'),
    ).toMatchObject({
      slots: null,
      rest: ['Slots: few'],
    })
    const list = read(
      page((html) => html.replace('<div>Nobody else is here.</div>', '<table><tr><td>Ox</table>')),
    )
    expect(list.near[1]).toMatchObject({ name: 'Creatures', empty: '', unread: true })
    // Someone without a heading is still there, because a check reaches them too.
    const stray = read(page((html) => html.replace('<h2>NPCs</h2>', '')))
    expect(everyone(stray).map(({ name }) => name)).toContain('Dara Winslow')
  })

  it.each([
    ['another title', (html: string) => html.replace('Slot(s) Remaining', 'places')],
    ['a card without a name', (html: string) => html.replace('Plumb 12', '')],
    ['a card without an id', (html: string) => html.replace('data-uid="10:3"', '')],
    ['no party box', (html: string) => html.replace('id="partybox"', '')],
    [
      'two layouts',
      (html: string) =>
        html.replace(
          '</form></div></div>',
          '</form></div></div><div class="cockpit_layout"></div>',
        ),
    ],
  ])('leaves a page with %s alone', (_, change) => {
    expect(bindParty(page(change))?.read() ?? null).toBeNull()
  })

  it('shows the answer of the page, but leaves one with controls where it is', () => {
    const answer = (html: string) => (body: string) =>
      body.replace('<div id="flashmsgArea">', '<div id="flashmsgArea">' + html)
    expect(
      read(page(answer('<div class="flash-msg flash-red">Too far away.</div>'))).notice,
    ).toEqual({ text: 'Too far away.', warning: true })
    const plain = bindParty(page())
    expect(plain?.also).toHaveLength(1)
    // A question that turns up later sends the page back to a fresh look.
    find('#flashmsgArea').innerHTML = '<div class="flash-msg">Sure? <button>Yes</button></div>'
    expect(plain?.read()).toBeNull()
    expect(bindParty(page(answer('<a href="/">Undo</a>')))?.also).toEqual([])
  })
})

describe('pressing on the Party page', () => {
  it('presses each original control once', () => {
    const model = read(page())
    const pressed = vi.fn<(name: string) => void>()
    const listen = (selector: string) => {
      find(selector).addEventListener('click', () => {
        pressed(selector)
      })
    }
    const own = '#partybox .item_box_wrap '
    const places = [
      own + '.action_wrap a',
      own + '.check_wrap span',
      '.positionTacticSelector',
      '.ui-toggle-checkboxes',
    ]
    for (const place of places) listen(place)
    const rusk = named(model, 'Rusk Adair')
    rusk.acts[0]?.control?.press()
    rusk.marks[1]?.control?.press()
    model.tactic?.control.press()
    model.all?.press()
    expect(pressed.mock.calls.flat()).toEqual(places)
  })

  it('asks the original checkbox and list each time', () => {
    const model = read(page())
    const { check } = named(model, 'Rusk Adair')
    expect(check?.isOn()).toBe(false)
    check?.press()
    expect(check?.isOn()).toBe(true)
    find<HTMLInputElement>('[value="10:1"]').checked = false
    expect(check?.isOn()).toBe(false)

    const changed = vi.fn<() => void>()
    const list = find<HTMLSelectElement>('select')
    list.addEventListener('change', changed)
    expect(model.orders?.current()).toBe('kick')
    model.orders?.choose('board')
    expect(list.value).toBe('board')
    expect(changed).toHaveBeenCalledOnce()
    const sent = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    find('form').addEventListener('submit', sent)
    model.orders?.send.press()
    expect(sent).toHaveBeenCalledOnce()
  })
})

describe('orders', () => {
  it('puts what destroys last and a kick apart', () => {
    const { orders } = read(page())
    expect(
      arrange(orders?.list ?? []).map(({ name, orders: list }) =>
        [name].concat(list.map(({ label }) => label)),
      ),
    ).toEqual([
      ['Tactics', 'Focus Fire'],
      ['Command', 'Board Entity'],
      ['Fitout', 'Pickup Only', 'Drop All'],
      ['', 'Kick from Party'],
    ])
  })

  it('says whom each one reaches, by the words of the page', () => {
    const model = read(page())
    const all = everyone(model)
    const range = (value: string) => {
      const order = model.orders?.list.find((entry) => entry.value === value)
      if (!order) throw new Error('No order ' + value)
      const { whole, reached, left, why } = reach(order, all, model.members)
      return [whole, reached.map(({ name }) => name), left.map(({ name }) => name), why]
    }
    const [rusk, plumb, dara] = ['Rusk Adair', 'Plumb 12', 'Dara Winslow']
    expect(range('kick')).toEqual([false, [rusk, plumb], [dara], 'not in your party'])
    expect(range('tactics_focus')).toEqual([true, [rusk, plumb], [], ''])
    expect(range('board')).toEqual([false, [rusk, plumb, dara], [], ''])
    expect(range('fitout_pickup_only')).toEqual([false, [rusk, dara], [plumb], 'not an NPC'])
  })
})

describe('seats', () => {
  it('gives half a slot one lamp of two', () => {
    expect(seatsOf({ slots: 0.5 })).toEqual([['lit', 'open']])
    expect(seatsOf({ slots: 2 })).toEqual([
      ['lit', 'lit'],
      ['lit', 'lit'],
    ])
    expect(seatsOf({ slots: null })).toHaveLength(1)
  })

  it('shows someone who could join only where there is room', () => {
    expect(bench(0, 1)).toEqual([])
    expect(bench(1.5, 0.5)).toEqual([
      ['lit', 'guest'],
      ['open', 'open'],
    ])
    expect(bench(1.5, 1)).toEqual([
      ['lit', 'open'],
      ['guest', 'guest'],
    ])
    expect(bench(1, 2)).toEqual([['open', 'open']])
  })

  it('counts what is missing', () => {
    const member = named(read(page()), 'Rusk Adair')
    expect(shortBy(0.5, member)).toBe(0.5)
    expect(shortBy(3, member)).toBe(0)
    expect(shortBy(0, { ...member, slots: null })).toBe(0)
    expect([1, 0.5, 2].map(slotWords)).toEqual(['1 slot', '0.5 slots', '2 slots'])
  })
})

describe('reading people', () => {
  it('knows the way to a squad and a sign that needs a look', () => {
    const member = named(read(page()), 'Rusk Adair')
    expect(squad(member)?.words).toBe('Party Member')
    expect(signs(member).map(({ words }) => words)).toEqual(['Partial Items Equipped'])
    expect(signs(member).every(needsLook)).toBe(true)
  })

  it('finds people by everything the page says of them', () => {
    const members = everyone(read(page()))
    const names = (query: string) => matching(members, query).map(({ name }) => name)
    expect(names('GUARD neutral')).toEqual(['Dara Winslow'])
    expect(names('partial')).toEqual(['Rusk Adair'])
    expect(names('human')).toEqual(['Rusk Adair', 'Dara Winslow'])
    expect(names('')).toHaveLength(3)
    expect(names('nobody')).toEqual([])
  })
})
