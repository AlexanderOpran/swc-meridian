import { describe, expect, it, onTestFinished } from 'vitest'
import {
  activityName,
  directory,
  quickLinks,
  railLinks,
  sectionOf,
  siblings,
  type Destination,
  type Group,
} from '../../src/features/shell/directory'
import { pageName, withNearbyPages } from '../../src/adapters/nearby-pages'

function destinations(group: Group, ...labels: string[]): Destination[] {
  return labels.map((label) => ({
    group,
    label,
    href: '/fixture/' + encodeURIComponent(label),
    current: label === 'Items',
  }))
}

const links = [
  ...destinations(
    'Personal inventory',
    'Ships',
    'Vehicles',
    'Items',
    'Droids',
    'Stations',
    'Facilities',
    'NPCs',
    'Creatures',
    'Raw Materials',
  ),
  ...destinations('Manage', 'Credits', 'Market', 'Character', 'Faction'),
  ...destinations('Control', 'Room Travel', 'Equipment', 'Party'),
  ...destinations('Community', 'Members', 'Rules', 'Community', 'Chat'),
]

function labels(query: string) {
  return directory(links, query).flatMap(({ matches }) => matches.map((link) => link.label))
}

describe('destination search', () => {
  it.each([
    ['eqp', 'Equipment'],
    ['rmt', 'Room Travel'],
    ['drod', 'Droids'],
    ['pos equip', 'Equipment'],
    ['position eqp', 'Equipment'],
    ['inv rm', 'Raw Materials'],
    ['rawmat', 'Raw Materials'],
    ['  inv   rAW ', 'Raw Materials'],
    ['material RAW', 'Raw Materials'],
    ['room tr', 'Room Travel'],
    ['shIp', 'Ships'],
    ['roid', 'Droids'],
  ])('finds only the matching destination for %s', (query, expected) => {
    expect(labels(query)).toEqual([expected])
  })

  it('prefers initials to skipped letters and keeps both plausible destinations', () => {
    expect(labels('rm')).toEqual(['Raw Materials', 'Room Travel'])
    expect(labels('rt')).toEqual(['Room Travel', 'Party'])
  })

  it('ranks direct labels above partial and group matches', () => {
    for (const link of links) {
      expect(directory(links, link.label)[0]?.matches[0]).toBe(link)
    }
    expect(labels('it')[0]).toBe('Items')
    expect(labels('Community')).toEqual(['Community', 'Members', 'Chat', 'Rules'])
    expect(labels('position')).toEqual(['Equipment', 'Party', 'Room Travel'])
    expect(labels('control')).toEqual(labels('position'))
  })

  it('requires every word to match the same destination or its group', () => {
    expect(labels('position ships')).toEqual([])
    expect(labels('inventory unknown')).toEqual([])
    expect(labels('eqp droids')).toEqual([])
    expect(labels('fixture')).toEqual([])
    expect(labels('.*')).toEqual([])
  })

  it('shows every link in the shared order when cleared', () => {
    const groups = directory(links, '  \t')
    expect(groups.map(({ group }) => group)).toEqual([
      'You',
      'Personal inventory',
      'Travel',
      'Business',
      'Community',
    ])
    expect(groups.map(({ matches }) => matches.map(({ label }) => label))).toEqual([
      ['Character', 'Equipment', 'Party'],
      [
        'Items',
        'Ships',
        'Vehicles',
        'Droids',
        'NPCs',
        'Creatures',
        'Stations',
        'Facilities',
        'Raw Materials',
      ],
      ['Room Travel'],
      ['Credits', 'Market', 'Faction'],
      ['Members', 'Chat', 'Community', 'Rules'],
    ])
    expect(groups.flatMap(({ matches }) => matches)).toHaveLength(links.length)
  })

  it('keeps an unknown page out of the short list until somebody looks for it', () => {
    const more = [...links, ...destinations('Community', 'Overview')]
    expect(directory(more, '').flatMap(({ matches }) => matches)).toHaveLength(links.length)
    expect(directory(more, 'over').flatMap(({ matches }) => matches.map((l) => l.label))).toEqual([
      'Overview',
    ])
    expect(sectionOf({ group: 'Manage', label: 'Ledger', href: '/', current: false })).toBe(
      'Business',
    )
  })

  it('returns only the original available links and leaves the current one intact', () => {
    const available = links.filter(({ label }) => label !== 'Equipment')
    const current = available.find((link) => link.current)
    expect(directory(available, 'eqp')).toEqual([])
    expect(directory(available, 'items')[0]?.matches[0]).toBe(current)
    expect(current?.current).toBe(true)
  })
})

describe('one order of destinations', () => {
  function at(label: string) {
    return links.map((link) => ({ ...link, current: link.label === label }))
  }
  const names = (set: Destination[]) => set.map(({ label }) => label)

  const you = ['Character', 'Equipment', 'Party']
  const assets = ['Items', 'Ships', 'Vehicles', 'Droids']

  it('orders the rail from near to far and adds any other page after it', () => {
    expect(railLinks(at('Items')).map(names)).toEqual([you, assets, ['Room Travel']])
    for (const elsewhere of ['NPCs', 'Faction', 'Rules'])
      expect(railLinks(at(elsewhere)).map(names)).toEqual([
        you,
        assets,
        ['Room Travel'],
        [elsewhere],
      ])
  })

  it.each(['Cockpit', 'Scanner', 'Travel Planner'])(
    'adds %s to the ways to travel, after the fixed stations, so none of them moves',
    (label) => {
      const under: Destination[] = [
        { group: 'Control', label, href: '/' + label, current: true },
        ...links.map((link) => ({ ...link, current: false })),
      ]
      expect(railLinks(under).map(names)).toEqual([you, assets, ['Room Travel', label]])
    },
  )

  it('leaves no gap in the rail for a set the game does not offer', () => {
    const control = links.filter(({ group }) => group === 'Control')
    expect(railLinks(control).map(names)).toEqual([['Equipment', 'Party'], ['Room Travel']])
  })

  it.each([
    ['Items', ['Items', 'Ships', 'Vehicles', 'Droids']],
    ['Creatures', ['Items', 'Ships', 'Vehicles', 'Creatures']],
    ['Party', ['Equipment', 'Party', 'Items', 'Room Travel']],
    ['Character', ['Character', 'Equipment', 'Items', 'Room Travel']],
    ['Chat', ['Equipment', 'Items', 'Room Travel', 'Chat']],
  ])('gives the compact bar four shortcuts in that order on %s', (current, expected) => {
    expect(names(quickLinks(at(current)))).toEqual(expected)
  })

  it('never reorders the list it was given', () => {
    const before = names(links)
    directory(links, '')
    railLinks(links)
    quickLinks(links)
    expect(names(links)).toEqual(before)
  })

  it('names an owned category after the inventory it belongs to', () => {
    expect(links.filter((link) => link.group === 'Control').map(activityName)).toEqual([
      'Room Travel',
      'Equipment',
      'Party',
    ])
    expect(new Set(links.slice(0, 9).map(activityName))).toEqual(new Set(['Personal inventory']))
  })
})

describe('where the player is', () => {
  /** The row of menus above the travel and weapons pages, with one of them open. */
  function onPage(path: string, ...rows: [name: string, href: string][]) {
    const home = location.href
    history.replaceState(null, '', path)
    document.body.innerHTML = `<div class="cockpit_nav_bar">${rows
      .map(([name, href]) => `<a href="${href}"><input type="button" value="${name}"></a>`)
      .join('')}</div>`
    onTestFinished(() => {
      document.body.replaceChildren()
      history.replaceState(null, '', home)
    })
  }
  const targeting = '/members/position/weapons/index.php'
  const overview = '/members/position/weapons/overview.php'
  const repair = '/members/position/repair/index.php'
  const main: Destination[] = links.map((link) => ({ ...link, current: false }))
  const added = (known: Destination[]) =>
    withNearbyPages(known, document)
      .slice(known.length)
      .map(({ label, current }) => [label, current])

  it('knows both weapons pages, which the main menu leaves out, and which one is open', () => {
    onPage(
      overview,
      ['Party', '/members/position/party/index.php'],
      ['Weapons Targeting', targeting],
      ['Weapons Overview', overview],
      ['Repair', repair],
    )
    expect(added(main)).toEqual([
      ['Weapons Targeting', false],
      ['Weapons Overview', true],
    ])
    const all = withNearbyPages(main, document)
    const open = all.find((link) => link.current)
    expect(open && siblings(all, open).map(({ label }) => label)).toEqual([
      'Weapons Targeting',
      'Weapons Overview',
    ])
    expect(railLinks(all).at(-1)).toEqual([open])
    expect(directory(all, '').map(({ group }) => group)).toContain('Combat')
  })

  it('adds any other page of that row only while the player is on it', () => {
    onPage(repair, ['Weapons Overview', overview], ['Repair', repair])
    expect(added(main)).toEqual([
      ['Weapons Overview', false],
      ['Repair', true],
    ])
    // The main menu already knows this page, so nothing else can be the current one.
    expect(added(links)).toEqual([['Weapons Overview', false]])
  })

  it('leaves out a link to another site', () => {
    onPage(overview, ['Weapons Overview', 'https://example.com/members/position/weapons/'])
    expect(added(main)).toEqual([])
  })

  it('reads the name of a page from its title and ignores any other title', () => {
    expect(pageName('::Weapons - Overview - Star Wars Combine::')).toBe('Weapons - Overview')
    expect(pageName('Star Wars Combine')).toBe('')
    expect(pageName('Fictional preview')).toBe('')
  })
})
