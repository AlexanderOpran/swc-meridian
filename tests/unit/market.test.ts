import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bindMarket } from '../../src/adapters/market'
import MarketScreen from '../../src/features/market/MarketScreen.vue'
import {
  arranged,
  found,
  kindsOf,
  ordered,
  type Goods,
  type MarketModel,
} from '../../src/features/market/model'
import { pieces } from '../../src/ui/found'

interface Entry {
  id: number
  name: string
  chapter?: string
  listed?: string
  more?: string
  large?: string
}

const lists = [
  ['Ships', 2, '1'],
  ['Vehicles', 3, '0'],
  ['Facilities', 4, '1'],
  ['Materials', 16, '18'],
  ['Items', 12, '7,421'],
] as const

const warning = `<span class="warning">You are not in a market. <br><br>You must be in a Trading
  Station to make bids or sell.</span>`

/** The real structure of one type: an empty link to the rules, the picture, then the facts. */
const entry = ({ id, name, chapter = 'Trophy', listed = '3', more = '', large = '' }: Entry) => `
  <div align="center"><table class="tableheader"><tbody><tr>
    <td width="110"><a href="/rules/?${chapter}&amp;ID=${id}" target="_blank"></a>
      <a href="${large || `/items/${id}/large.jpg`}" rel="lightbox" title="${name}">
        <img src="/items/${id}/main.jpg" class="blockImage" alt="${name}" loading="lazy"></a></td>
    <td valign="top"><strong>${name}</strong><br><br>» Number Listed: ${listed}<br>${more}
      »<a href="index.php?entity_type=12&amp;type_id=${id}"> View All Of This Type</a><br></td>
  </tr></tbody></table></div><br>`

const goods: readonly Entry[] = [
  { id: 41, name: 'Bellshore Shell' },
  { id: 42, name: 'Field Dressing', chapter: 'Medical_Items', listed: '7418' },
]

interface Page {
  title?: string
  list?: string
  hall?: string
  inside?: string
  bids?: string
  below?: string
  row?: string
}

function show({
  title = 'Items',
  list = goods.map(entry).join(''),
  hall = warning,
  inside = '',
  bids = 'None',
  below = '',
  row = '',
}: Page = {}) {
  document.body.innerHTML = `<div class="swc-content-left"><div id="flashmsgArea"></div>
    <div class="tablecell horizontal-menu">
      ${lists.map(([name, id]) => `<a href="index.php?entity_type=${id}">${name}</a>`).join('')}
      <a href="/forum/forum.php?forumID=1" style="float: right">Traders Lounge</a>${row}</div>
    <table><tbody><tr><td class="menucell"><table><tbody><tr>
      <td rowspan="2"><table><tbody><tr><td><div><h2>${title} Listed on the Market</h2>${list}</div>
        ${below}</td></tr></tbody></table></td>
      <td width="280"><table><tbody><tr><td class="tableheader">
          <div align="center"><h3>Galactic Market${inside}</h3></div>${hall}<br><br>
          ${lists
            .map(
              ([name, id, count]) =>
                `» <a href="index.php?entity_type=${id}"> ${name} </a> (${count} Listed) <br>`,
            )
            .join('')}
        </td></tr></tbody></table>
        <table><tbody><tr><td class="tableheader"><div align="center"><h3>Current Bids</h3></div>
          <div id="character_bids">${bids}</div></td></tr></tbody></table></td>
    </tr></tbody></table></td></tr></tbody></table></div>`
  const column = document.querySelector<HTMLElement>('.swc-content-left')
  if (!column) throw new Error('No column')
  return bindMarket(column)
}

function read(page: Page = {}): MarketModel {
  const model = show(page)?.read()
  if (!model) throw new Error('The page was not read')
  return model as MarketModel
}

const path = (href: string) => new URL(href).pathname + new URL(href).search

beforeEach(() => {
  history.replaceState(null, '', '/members/market/index.php?entity_type=12')
})
afterEach(() => {
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

describe('the market page', () => {
  it('reads every type with its number, its kind and its own links', () => {
    const model = read()
    expect(model).toMatchObject({
      title: 'Market',
      heading: 'Items',
      current: 'Items',
      bids: false,
      more: false,
      words: [],
      goods: [
        { name: 'Bellshore Shell', kind: 'Trophy', listed: 3, rest: [] },
        { name: 'Field Dressing', kind: 'Medical Items', listed: 7418, rest: [] },
      ],
    })
    expect(model.goods.map(({ href, rules }) => [path(href), path(rules)])).toEqual([
      ['/members/market/index.php?entity_type=12&type_id=41', '/rules/?Trophy&ID=41'],
      ['/members/market/index.php?entity_type=12&type_id=42', '/rules/?Medical_Items&ID=42'],
    ])
  })

  it('reads the totals of all lists, and leaves the rest of the row to the menu', () => {
    const { categories, nav } = read()
    expect(categories.map(({ name, listed }) => [name, listed])).toEqual([
      ['Ships', 1],
      ['Vehicles', 0],
      ['Facilities', 1],
      ['Materials', 18],
      ['Items', 7421],
    ])
    expect(nav?.map(({ label }) => label)).toEqual(['Traders Lounge'])
  })

  it('keeps a list that only the row knows, without inventing a number', () => {
    const { categories } = read({ row: '<a href="index.php?entity_type=99">Kites</a>' })
    expect(categories.at(-1)).toMatchObject({ name: 'Kites', listed: null })
  })

  it('says once why nobody bids from here', () => {
    expect(read().standing).toEqual({
      text: 'You are not in a market.',
      terms: 'You must be in a Trading Station to make bids or sell.',
      warning: true,
    })
    expect(read({ hall: 'Kestrel Yard' }).standing).toEqual({
      text: 'Kestrel Yard',
      terms: '',
      warning: false,
    })
    expect(read({ hall: '' }).standing).toBeNull()
    expect(read({ hall: '', inside: '<br>Kestrel Yard' }).standing?.text).toBe('Kestrel Yard')
  })

  it('stands in for the row and the table, and leaves the messages of the game alone', () => {
    const binding = show()
    expect(binding?.root.tagName).toBe('TABLE')
    expect(binding?.also?.map(({ className }) => className)).toEqual(['tablecell horizontal-menu'])
  })

  it('points to bids and to controls that it does not know', () => {
    expect(read({ bids: 'Field Dressing, 40 credits' }).bids).toBe(true)
    expect(read({ bids: '<img src="/bid.gif">' }).bids).toBe(true)
    expect(read({ hall: `${warning}<form><button>Sell</button></form>` }).more).toBe(true)
    expect(read({ row: '<a href="/x" onclick="return ask()">Sell</a>' }).more).toBe(true)
  })

  it('opens the large picture through the game, once, and offers none that it lacks', () => {
    const large = '/noImageLarge.jpg'
    const model = read({
      list: entry({ id: 41, name: 'Shell' }) + entry({ id: 42, name: 'Moss', large }),
    })
    const press = vi.fn((event: Event) => {
      event.preventDefault()
    })
    document.querySelector('a[rel="lightbox"]')?.addEventListener('click', press)
    model.goods[0]?.enlarge?.press()
    expect(press).toHaveBeenCalledOnce()
    expect(model.goods[1]?.enlarge).toBeNull()
  })

  it('shows a line that it does not know in the words of the game', () => {
    const list = entry({ id: 41, name: 'Shell', more: '» Closing soon<br>' })
    expect(read({ list }).goods[0]?.rest).toEqual(['Closing soon'])
  })

  it('believes in an empty list only when the page counts nothing or says so', () => {
    expect(read({ title: 'Vehicles', list: '' })).toMatchObject({ current: 'Vehicles', goods: [] })
    expect(show({ list: '' })?.read()).toBeNull()
    expect(read({ list: '<p>Nothing is for sale today.</p>' }).words).toEqual([
      'Nothing is for sale today.',
    ])
  })

  it.each([
    ['single offers', { list: '<table class="tableheader"><tr><td>Offer 1</td></tr></table>' }],
    ['a type without a number', { list: entry({ id: 41, name: 'Shell', listed: 'some' }) }],
    ['a form in an entry', { list: entry({ id: 41, name: 'Shell', more: '<input name="bid">' }) }],
    ['an unknown part beside the list', { below: '<a href="?page=2">Next page</a>' }],
    ['another heading', { title: 'Your items </h2><h2>' }],
  ])('leaves a page with %s to the game', (_, page) => {
    expect(show(page)?.read()).toBeNull()
  })
})

const piece = (key: number, name: string, kind: string, listed: number): Goods => ({
  key,
  name,
  kind,
  rules: kind && '/rules/',
  listed,
  rest: [],
  href: `/market?type_id=${key}`,
  paint: () => () => undefined,
  enlarge: null,
})
const shelf = [
  piece(1, 'Aster Moss', 'Trophy', 3),
  piece(2, 'Burn Gel', 'Medical Items', 5120),
  piece(3, 'Deck Boots', 'Clothing', 58),
  piece(4, 'Fern Tail', 'Trophy', 19),
  piece(5, 'Fog Lamp', 'Tools', 4),
  piece(6, 'Gannet Feather', 'Trophy', 205),
  piece(7, 'Splint', 'Medical Items', 143),
]

describe('browsing the market', () => {
  it('adds up each kind from the numbers of the page', () => {
    expect(kindsOf(shelf)).toEqual([
      { name: 'Clothing', types: 1, listed: 58 },
      { name: 'Medical Items', types: 2, listed: 5263 },
      { name: 'Tools', types: 1, listed: 4 },
      { name: 'Trophy', types: 3, listed: 227 },
    ])
    expect(kindsOf([piece(1, 'Moss', '', 3)])).toEqual([])
  })

  it('keeps the lists in the order of the rail', () => {
    const names = ['Ships', 'Kites', 'Materials', 'Items', 'Droids']
    const lists = names.map((name) => ({ name, href: '/', listed: 0 }))
    expect(arranged(lists).map(({ name }) => name)).toEqual([
      'Items',
      'Ships',
      'Droids',
      'Materials',
      'Kites',
    ])
  })

  it('finds words in any order, in the name and in the kind', () => {
    const names = (query: string) => found(shelf, query).map(({ name }) => name)
    expect(names(' TAIL fern ')).toEqual(['Fern Tail'])
    expect(names('medical')).toEqual(['Burn Gel', 'Splint'])
    expect(names('')).toHaveLength(7)
  })

  it('puts the most listed first and keeps the order of the page otherwise', () => {
    expect(ordered(shelf, 'listed').map(({ key }) => key)).toEqual([2, 6, 7, 3, 4, 5, 1])
    expect(ordered(shelf, 'name')).toEqual(shelf)
  })

  it('marks what was found, whatever the player types', () => {
    expect(pieces('Fern Tail', 'ta fe')).toEqual([
      { text: 'Fe', hit: true },
      { text: 'rn ', hit: false },
      { text: 'Ta', hit: true },
      { text: 'il', hit: false },
    ])
    expect(pieces('Lamp (old)', '(')).toContainEqual({ text: '(', hit: true })
    expect(pieces('Lamp', '')).toEqual([{ text: 'Lamp', hit: false }])
  })
})

const model = (change: Partial<MarketModel> = {}): MarketModel => ({
  title: 'Market',
  place: [],
  notice: null,
  heading: 'Items',
  current: 'Items',
  categories: [
    { name: 'Vehicles', href: '/market?entity_type=3', listed: 0 },
    { name: 'Items', href: '/market?entity_type=12', listed: 5552 },
  ],
  goods: shelf,
  words: [],
  standing: null,
  bids: false,
  more: false,
  ...change,
})
const names = (view: ReturnType<typeof mount>) =>
  view.findAll('.good-name').map((name) => name.text())

describe('the market screen', () => {
  it('narrows by kind and by words, and leads back to everything', async () => {
    const view = mount(MarketScreen, { props: { model: model() }, attachTo: document.body })
    expect(view.get('.tally').text()).toBe('7 types')
    await view.findAll('.kind')[4]?.trigger('click')
    expect(names(view)).toEqual(['Aster Moss', 'Fern Tail', 'Gannet Feather'])
    expect(view.get('.tally').text()).toBe('3 of 7 types')
    await view.get('input').setValue('gel')
    expect(view.get('.stock-none').text()).toBe('Nothing in Trophy matches “gel”.')
    // The index shows which kinds do have a match.
    expect(view.findAll('.kind:not(.none)').map((kind) => kind.text())).toEqual([
      'All kinds, 5,120 listed',
      'Medical Items, 5,120 listed',
    ])
    await view.get('.find-all').trigger('click')
    expect(names(view)).toHaveLength(7)
    view.unmount()
  })

  it('takes back one step with Escape', async () => {
    const view = mount(MarketScreen, { props: { model: model() }, attachTo: document.body })
    await view.findAll('.kind')[4]?.trigger('click')
    await view.get('input').setValue('fern')
    const escape = () => view.get('input').trigger('keydown', { key: 'Escape' })
    await escape()
    expect(names(view)).toHaveLength(3)
    await escape()
    expect(names(view)).toHaveLength(7)
    view.unmount()
  })

  it('offers no tools for a handful and says when nothing is listed', () => {
    const few = mount(MarketScreen, { props: { model: model({ goods: shelf.slice(0, 2) }) } })
    expect(few.find('input').exists()).toBe(false)
    expect(few.find('.kinds').exists()).toBe(false)
    const none = mount(MarketScreen, {
      props: { model: model({ heading: 'Vehicles', current: 'Vehicles', goods: [] }) },
    })
    expect(none.get('.empty-view').text()).toBe('No vehicles are listed.')
    expect(none.find('.tally').exists()).toBe(false)
  })

  it('mentions bids only when there are some', () => {
    const quiet = mount(MarketScreen, { props: { model: model() } })
    expect(quiet.find('.standing').exists()).toBe(false)
    const busy = mount(MarketScreen, { props: { model: model({ bids: true }) } })
    expect(busy.get('.standing').text()).toBe(
      'You have current bids. See them on the original page.',
    )
  })
})
