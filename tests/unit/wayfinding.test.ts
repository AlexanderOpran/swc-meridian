import { describe, expect, it } from 'vitest'
import { neighbor } from '../../src/features/items/wayfinding'
import { hiddenMatch, matchingItems, type Item } from '../../src/features/items/model'
import { place } from './gear'

function slot(left: number, top: number, width = 120, height = 80) {
  return { box: { left, top, right: left + width, bottom: top + height } }
}

describe('Following an inventory shelf', () => {
  it('moves to the nearest aligned slot when other columns are uneven', () => {
    const start = slot(124, 85)
    const below = slot(124, 169, 120, 115)
    const short = slot(0, 0, 120, 86)
    const left = slot(0, 88, 120, 160)
    const far = slot(372, 85)
    const right = slot(248, 0, 120, 192)
    const cards = [below, short, far, left, right, start]
    expect(neighbor(start, cards, 'ArrowDown')).toBe(below)
    expect(neighbor(start, cards, 'ArrowUp')).toBeUndefined()
    expect(neighbor(start, cards, 'ArrowRight')).toBe(right)
    expect(neighbor(start, cards, 'ArrowLeft')).toBe(left)
    expect(neighbor(left, cards, 'ArrowLeft')).toBeUndefined()
  })

  it('avoids diagonals, collapsed rows and wrapping at a boundary', () => {
    const here = slot(0, 0)
    const tiles = [slot(120, 80), slot(140, 12, 0, 0), slot(14, 86, 120, 0), here]
    for (const direction of ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'] as const) {
      expect(neighbor(here, tiles, direction)).toBeUndefined()
    }
  })

  it('accounts for fractional device pixels at the join between rows', () => {
    const a = slot(0, 0)
    const b = slot(3, 79.8)
    expect(neighbor(a, [a, b], 'ArrowDown')).toBe(b)
    expect(neighbor(b, [b, a], 'ArrowUp')).toBe(a)
  })

  it('finds different words across native fields without implying any changes', () => {
    const item: Item = {
      key: 7,
      name: 'Deepwell',
      type: 'Rebreather',
      notes: [{ label: 'Info', value: 'Engineering' }],
      status: [{ warning: true, text: 'Replace filter' }],
      location: place('Dock 3', 'Ember Quay'),
      artwork: false,
      selected: false,
    }
    expect(matchingItems([item], '  eMbEr   FILTER    dock 3 ')).toEqual([item])
    expect(matchingItems([item], 'Deepwell motor')).toEqual([])
    expect(matchingItems([item], 'filter rebr')).toEqual([item])
    expect(matchingItems([item], 'engineering quay')).toEqual([item])
    expect(item.selected).toBe(false)
    // Only a match that the short line doesn't show needs an explanation.
    expect(hiddenMatch(item, ['Dock 3'], 'rebreather dock')).toBe('')
    expect(hiddenMatch(item, ['Dock 3'], 'deepwell quay')).toContain('Ember Quay')
    expect(hiddenMatch(item, ['Dock 3'], 'engineering')).toBe('Info Engineering')
  })
})
