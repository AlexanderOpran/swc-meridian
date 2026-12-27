import { describe, expect, it } from 'vitest'
import { locations } from '../../src/features/items/locations'
import { projectItems, type Item } from '../../src/features/items/model'

function item(key: number, location: string[], status: Item['status'] = []): Item {
  return {
    key,
    name: 'Reserve',
    type: 'Power cell',
    selected: false,
    artwork: false,
    location,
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
      { label: 'Farwater', keys: [9, 3], warnings: 0 },
      { label: 'Aster Vale', keys: [5, 2], warnings: 0 },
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
      { label: '', keys: [4, 2], warnings: 0 },
      { label: 'Location unavailable', keys: [7], warnings: 0 },
      { label: '__proto__', keys: [5], warnings: 0 },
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
    expect(locations(gear)).toEqual([{ label: 'Farwater', keys: [1, 2, 3], warnings: 2 }])
  })

  it('ends a resolved warning review while ordinary inspection of the same item remains valid', () => {
    const ready = item(8, ['Farwater'])
    const alert = { ...ready, status: [{ text: 'Low charge', warning: true }] }
    const review = { kind: 'item', key: 8, warnings: true } as const
    const view = projectItems([alert], 'unrelated search', review)
    expect(view.matches).toEqual([])
    expect(view.active).toBe(alert)
    expect(view.reviewingWarnings).toBe(true)
    const restored = projectItems([ready], '', review)
    expect(restored.active).toBeNull()
    expect(restored.reviewingWarnings).toBe(false)
    expect(projectItems([ready], '', { kind: 'item', key: 8 }).active).toBe(ready)
  })
})
