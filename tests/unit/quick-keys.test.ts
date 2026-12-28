import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import type { Destination } from '../../src/features/shell/directory'
import { occupied, quickKeys, useQuickKeys } from '../../src/features/shell/quick-keys'

enableAutoUnmount(afterEach)

const link = (group: Destination['group'], label: string): Destination => ({
  group,
  label,
  href: '/fixture/' + encodeURIComponent(label),
  current: false,
})

describe('quick keys', () => {
  const pressed = vi.fn<(name: string) => void>()
  let numbers = false

  /** A rail with two stations, beside whatever `page` holds. */
  function rail(page = '') {
    document.body.innerHTML = page
    const stations = ['Character', 'Equipment'].map((name) => {
      const station = document.createElement('button')
      station.addEventListener('click', () => pressed(name))
      return station
    })
    mount(
      defineComponent(() => {
        const shown = useQuickKeys((index) => stations[index])
        return () => {
          numbers = shown.value
          return h('i')
        }
      }),
    )
  }
  function key(type: 'keydown' | 'keyup', init: KeyboardEventInit, from = 'body') {
    const event = new KeyboardEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    })
    document.querySelector(from)?.dispatchEvent(event)
    return event.defaultPrevented
  }
  const alt = { key: 'Alt', altKey: true }
  const digit = (number: number) => ({ key: `${number}`, code: `Digit${number}`, altKey: true })

  beforeEach(() => {
    vi.useFakeTimers()
    pressed.mockClear()
    numbers = false
  })
  afterEach(() => {
    vi.useRealTimers()
    document.body.replaceChildren()
  })

  it('numbers the stations from the top and stops at nine', () => {
    const names = ['Character', 'Equipment', 'Party', 'Room Travel', 'Cockpit']
    const things = ['Items', 'Ships', 'Vehicles', 'Droids']
    const keys = quickKeys([
      ...names.map((name) => link('Control', name)),
      ...things.map((name) => link('Personal inventory', name)),
    ])
    expect(keys.slice(0, 4)).toEqual(['Character', 'Equipment', 'Party', 'Items'])
    expect(keys.length).toBeLessThanOrEqual(9)
  })

  it('shows the numbers only while Alt is held for a moment', async () => {
    rail()
    key('keydown', alt)
    await vi.advanceTimersByTimeAsync(200)
    expect(numbers).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    expect(numbers).toBe(true)
    // The browser would open its own menu now.
    expect(key('keyup', { key: 'Alt' })).toBe(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(numbers).toBe(false)
  })

  it('leaves a short press of Alt to the browser', () => {
    rail()
    key('keydown', alt)
    expect(key('keyup', { key: 'Alt' })).toBe(false)
  })

  it('presses one station once, also while the key repeats', () => {
    rail()
    expect(key('keydown', digit(2))).toBe(true)
    expect(key('keydown', { ...digit(2), repeat: true })).toBe(true)
    expect(pressed.mock.calls).toEqual([['Equipment']])
  })

  it.each([
    ['no station has the number', digit(7), 'body'],
    ['Alt is not held', { ...digit(1), altKey: false }, 'body'],
    ['AltGr types a character', { ...digit(1), ctrlKey: true }, 'body'],
    ['the player writes', digit(1), 'textarea'],
    ['a field holds a number', digit(1), 'input'],
  ])('does nothing when %s', (_, init, from) => {
    rail('<textarea></textarea><input type="number">')
    expect(key('keydown', init, from)).toBe(false)
    expect(pressed).not.toHaveBeenCalled()
  })

  it('leaves the page to an open dialog', () => {
    rail('<div aria-modal="true"><button>Close</button></div>')
    key('keydown', digit(1), 'button')
    expect(pressed).not.toHaveBeenCalled()
  })

  it('takes a checkbox for no text field', () => {
    document.body.innerHTML = '<input type="checkbox"><input type="search">'
    const [check, search] = document.querySelectorAll('input')
    expect(check && occupied(check)).toBe(false)
    expect(search && occupied(search)).toBe(true)
  })
})
