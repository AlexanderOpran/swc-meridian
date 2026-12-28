import { describe, expect, it } from 'vitest'
import { locations, ownStops, placeOf, sharedStops } from '../../src/features/items/locations'
import { projectItems, type Item } from '../../src/features/items/model'
import { place, stop } from './gear'

function item(key: number, names: string[], status: Item['status'] = []): Item {
  return {
    key,
    name: 'Reserve',
    type: 'Power cell',
    notes: [],
    selected: false,
    artwork: false,
    location: place(...names),
    status,
  }
}

describe('equipment locations', () => {
  it('uses the last visible line and retains first occurrence and game order within each place', () => {
    const gear = [
      item(9, ['Locker 8', 'Farwater']),
      item(5, ['Locker 8', 'Aster Vale']),
      item(3, ['Bridge', ' Farwater ']),
      item(2, ['Aster Vale']),
    ]
    expect(locations(gear)).toEqual([
      { label: 'Farwater', keys: [9, 3], warnings: 0, checked: 0 },
      { label: 'Aster Vale', keys: [5, 2], warnings: 0, checked: 0 },
    ])
    expect(gear.map(({ key }) => key)).toEqual([9, 5, 3, 2])
  })

  it('keeps unavailable places separate from literal labels and preserves their spelling', () => {
    expect(locations([])).toEqual([])
    expect(
      locations([
        item(4, []),
        item(7, ['Location unavailable']),
        item(2, [' ']),
        item(5, ['__proto__']),
      ]),
    ).toEqual([
      { label: '', keys: [4, 2], warnings: 0, checked: 0 },
      { label: 'Location unavailable', keys: [7], warnings: 0, checked: 0 },
      { label: '__proto__', keys: [5], warnings: 0, checked: 0 },
    ])
  })

  it('counts each affected item once and only follows native warning flags', () => {
    const gear = [
      item(1, ['Farwater'], [{ text: 'Low charge', warning: false }]),
      item(
        2,
        ['Farwater'],
        [
          { text: 'Low charge', warning: true },
          { text: 'Service due', warning: true },
        ],
      ),
      item(
        3,
        ['Farwater'],
        [
          { text: 'Utility', warning: false },
          { text: 'At risk', warning: true },
        ],
      ),
    ]
    expect(locations(gear)).toEqual([
      { label: 'Farwater', keys: [1, 2, 3], warnings: 2, checked: 0 },
    ])
  })

  it('ends a resolved warning review while ordinary inspection of the same item remains valid', () => {
    const ready = item(8, ['Farwater'])
    const alert = { ...ready, status: [{ text: 'Low charge', warning: true }] }
    const review = { kind: 'item', key: 8, warnings: true } as const
    const view = projectItems([alert], { query: 'unrelated search', inspection: review })
    expect(view.matches).toEqual([])
    expect(view.active).toBe(alert)
    expect(view.reviewingWarnings).toBe(true)
    const restored = projectItems([ready], { query: '', inspection: review })
    expect(restored.active).toBeNull()
    expect(restored.reviewingWarnings).toBe(false)
    expect(projectItems([ready], { query: '', inspection: { kind: 'item', key: 8 } }).active).toBe(
      ready,
    )
  })
  it('counts the checks at each place, so a jump can say what waits there', () => {
    const gear = [
      { ...item(1, ['Farwater']), selected: true },
      item(2, ['Aster Vale']),
      { ...item(3, ['Farwater']), selected: true },
    ]
    expect(locations(gear).map(({ label, checked }) => [label, checked])).toEqual([
      ['Farwater', 2],
      ['Aster Vale', 0],
    ])
  })

  it('looks for an item at its carrier, then in its craft, then on the nearest world', () => {
    const world = stop('world', 'Bellshore', 'Planet')
    const sector = stop('world', 'Tarn Reach', 'Sector')
    const room = stop('room', 'Cargo bay', 'Room')
    const craft = stop('craft', 'Silver Thread', 'Stored in')
    const person = stop('carrier', 'Mira Fen', 'Carried by')
    expect(placeOf({ location: [person, craft, room, world] })).toBe('Mira Fen')
    expect(placeOf({ location: [craft, room, world] })).toBe('Silver Thread')
    expect(placeOf({ location: [room, world, sector] })).toBe('Bellshore')
    expect(placeOf({ location: [room] })).toBe('Cargo bay')
  })

  it('says once what a whole group shares, and leaves the rest to each item', () => {
    const world = stop('world', 'Bellshore', 'Planet')
    const craft = stop('craft', 'Silver Thread', 'Stored in')
    const cargo = { location: [craft, stop('room', 'Cargo bay', 'Room'), world] }
    const bridge = { location: [craft, stop('room', 'Bridge', 'Room'), world] }
    const shared = sharedStops([cargo, bridge])
    expect(shared.map(({ name }) => name)).toEqual(['Bellshore'])
    expect(ownStops(bridge, shared).map(({ name }) => name)).toEqual(['Bridge'])
    expect(sharedStops([])).toEqual([])
  })

  it('picks out one place by its exact name and lets a search replace it', () => {
    const gear = [
      item(1, ['Farwater']),
      item(2, ['Farwater Station']),
      item(3, ['Dock 1', 'Farwater']),
    ]
    const keys = (query: string, spot: string | null) =>
      projectItems(gear, { query, inspection: null, spot }).matches.map(({ key }) => key)
    expect(keys('', 'Farwater')).toEqual([1, 3])
    expect(keys('station', 'Farwater')).toEqual([2])
    expect(keys('', null)).toEqual([1, 2, 3])
    // The place can leave the page while it is picked out. Nothing else takes its part.
    expect(keys('', 'Ember Quay')).toEqual([])
  })
})
