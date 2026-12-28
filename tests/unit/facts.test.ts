import { describe, expect, it } from 'vitest'
import { readStatus } from '../../src/features/items/facts'

const line = (text: string, warning = false) => ({ text, warning })

describe('readStatus', () => {
  it('puts the state first and gives every other fact its own label', () => {
    const { alerts, condition, facts } = readStatus({
      status: [line('Ready'), line('Slot · Belt'), line('Owner: Survey team')],
    })
    expect(alerts).toEqual([])
    expect(condition?.text).toBe('Ready')
    expect(facts.map(({ label, line: { text } }) => [label, text])).toEqual([
      ['Slot', 'Belt'],
      ['Owner', 'Survey team'],
    ])
  })

  it('lets a warning take the place of the state and keeps its measurement beside it', () => {
    const { alerts, condition, measured, facts } = readStatus({
      status: [line('Low charge', true), line('Slot · Utility'), line('18% charge')],
    })
    expect(alerts.map(({ text }) => text)).toEqual(['Low charge'])
    expect(condition).toBeUndefined()
    expect(measured.map(({ text }) => text)).toEqual(['18% charge'])
    expect(facts.map(({ label }) => label)).toEqual(['Slot'])
  })

  it('never drops a line that it can’t name', () => {
    const { condition, facts } = readStatus({ status: [line('Ready'), line('In storage')] })
    expect(condition?.text).toBe('Ready')
    expect(facts).toEqual([{ label: 'Status', line: line('In storage') }])
  })
})
