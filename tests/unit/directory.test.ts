import { describe, expect, it } from 'vitest'
import { directory, type Destination, type Group } from '../../src/features/shell/directory'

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
    expect(labels('Community')).toEqual(['Community', 'Members', 'Rules', 'Chat'])
    expect(labels('position')).toEqual(['Room Travel', 'Equipment', 'Party'])
    expect(labels('control')).toEqual(labels('position'))
  })

  it('requires every word to match the same destination or its group', () => {
    expect(labels('position ships')).toEqual([])
    expect(labels('inventory unknown')).toEqual([])
    expect(labels('eqp droids')).toEqual([])
    expect(labels('fixture')).toEqual([])
    expect(labels('.*')).toEqual([])
  })

  it('keeps the original groups and link order when cleared', () => {
    const groups = directory(links, '  \t')
    expect(groups.map(({ group }) => group)).toEqual([
      'Control',
      'Personal inventory',
      'Manage',
      'Community',
    ])
    for (const { group, matches } of groups) {
      expect(matches).toEqual(links.filter((link) => link.group === group))
    }
  })

  it('returns only the original available links and leaves the current one intact', () => {
    const available = links.filter(({ label }) => label !== 'Equipment')
    const current = available.find((link) => link.current)
    expect(directory(available, 'eqp')).toEqual([])
    expect(directory(available, 'items')[0]?.matches[0]).toBe(current)
    expect(current?.current).toBe(true)
  })
})
