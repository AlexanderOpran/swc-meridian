import { describe, expect, it } from 'vitest'
import { arrange, stow } from '../../src/features/items/stowage'

const columnsOf = (counts: number[], columns: number) =>
  stow(counts, columns).map(({ band, column, span }) => [band, column, span])

describe('stowage plan', () => {
  it('gives every place one unbroken block, in the game’s order', () => {
    for (const columns of [1, 2, 3, 4, 5, 6]) {
      const counts = [5, 4, 3, 3, 1, 1, 8, 2]
      const berths = stow(counts, columns)
      expect(berths).toHaveLength(counts.length)
      let previous = { band: 0, end: 1 }
      for (const { band, column, span } of berths) {
        const start = band === previous.band ? previous.end : 1
        expect(band - previous.band === 0 || band - previous.band === 1).toBe(true)
        expect(column).toBe(start)
        expect(span).toBeGreaterThan(0)
        expect(column + span - 1).toBeLessThanOrEqual(columns)
        previous = { band, end: column + span }
      }
    }
  })

  it('shares a band when that saves height and never opens a column nobody can use', () => {
    // Four similar places stand side by side.
    expect(columnsOf([5, 4, 3, 3], 4)).toEqual([
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ])
    // One crowded place takes a full band. The spare column below goes to a deeper stack.
    expect(columnsOf([8, 2, 3, 3], 4)).toEqual([
      [0, 1, 4],
      [1, 1, 1],
      [1, 2, 2],
      [1, 4, 1],
    ])
    // Two single items never spread over six columns.
    expect(columnsOf([1, 1], 6)).toEqual([
      [0, 1, 1],
      [0, 2, 1],
    ])
    expect(columnsOf([3, 2], 1)).toEqual([
      [0, 1, 1],
      [1, 1, 1],
    ])
    expect(stow([], 4)).toEqual([])
  })

  it('keeps the plan when one item comes or goes and redraws it for a real saving', () => {
    const before = stow([5, 4, 3, 3], 4)
    // Planned from nothing, one item fewer would fold the first place and move all the others.
    expect(stow([5, 3, 3, 3], 4)).not.toEqual(before)
    expect(stow([5, 3, 3, 3], 4, before)).toEqual(before)
    expect(stow([6, 4, 3, 3], 4, before)).toEqual(before)
    // A delivery of eleven items is worth a new plan.
    expect(stow([16, 4, 3, 3], 4, before)).toEqual(stow([16, 4, 3, 3], 4))
    // Another set of places cannot use the old berths.
    expect(stow([5, 4, 3], 4, before)).toEqual(stow([5, 4, 3], 4))
  })

  it('lets a tall card push down only the cards beneath it', () => {
    const plan = arrange([{ heading: 40, items: [100, 180, 100, 100] }], 2, 4, 12)
    const [short, tall, underShort, underTall] = plan.items[0] ?? []
    expect(short).toEqual({ column: 1, row: 11, span: 25 })
    expect(tall).toEqual({ column: 2, row: 11, span: 45 })
    expect(underShort).toEqual({ column: 1, row: 39, span: 25 })
    expect(underTall).toEqual({ column: 2, row: 59, span: 25 })
    // The heading covers its bay, including the last card.
    expect(plan.headings).toEqual([{ column: 1, row: 1, span: 86, width: 2 }])
  })

  it('starts a band below the tallest bay before it and aligns headings within a band', () => {
    const plan = arrange(
      [
        { heading: 40, items: [100, 100] },
        { heading: 64, items: [100] },
        { heading: 40, items: [100, 100, 100] },
      ],
      3,
      4,
      12,
    )
    const [first, second, third] = plan.headings
    expect(first?.row).toBe(second?.row)
    // A wrapped heading keeps the first cards of the whole band level.
    expect(plan.items[0]?.[0]?.row).toBe(17)
    expect(plan.items[1]?.[0]?.row).toBe(17)
    expect(third?.row).toBeGreaterThanOrEqual((first?.row ?? 0) + (first?.span ?? 0))
    expect(arrange([], 3, 4, 12)).toEqual({ berths: [], headings: [], items: [] })
  })
})
