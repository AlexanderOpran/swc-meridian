import { describe, expect, it } from 'vitest'
import { readGauge } from '../../src/features/items/gauge'

const line = (text: string, warning = false) => ({ text, warning })

describe('readGauge', () => {
  it('draws only a line that already states a share of a whole', () => {
    expect(readGauge(line('92% charge · Sample'), [])).toEqual({ percent: 92, low: false })
    expect(readGauge(line('7.5 % shielding'), [])).toEqual({ percent: 7.5, low: false })
    expect(readGauge(line('0% charge'), [])).toEqual({ percent: 0, low: false })
    for (const text of ['Ready', 'Slot · Belt', 'Charge 92%', '140% output', '18 cells', '%'])
      expect(readGauge(line(text), [])).toBeNull()
  })

  it('takes its warning from the game, never from the number', () => {
    const charge = line('18% charge · Sample')
    expect(readGauge(charge, [line('Ready'), charge])?.low).toBe(false)
    expect(readGauge(charge, [line('Low charge', true), charge])?.low).toBe(true)
    expect(readGauge(charge, [line('Seal damaged', true), charge])?.low).toBe(false)
    expect(readGauge(line('18% charge', true), [])?.low).toBe(true)
  })
})
