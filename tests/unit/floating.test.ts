import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rememberPosition, restorePosition } from '../../src/integration/dom'
import { floatBeside, previewIntent } from '../../src/integration/floating'

let dispose: (() => void) | undefined

afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  vi.useRealTimers()
})

function resizeFixture() {
  const query = window.matchMedia('not all')
  const matches = vi.spyOn(query, 'matches', 'get').mockReturnValue(false)
  vi.spyOn(window, 'matchMedia').mockReturnValue(query)
  return (compact: boolean, source: 'resize' | 'change' = 'change') => {
    matches.mockReturnValue(compact)
    if (source === 'resize') window.dispatchEvent(new Event('resize'))
    else query.dispatchEvent(new Event('change'))
  }
}

function open(role: 'dialog' | 'tooltip' = 'dialog') {
  const anchor = document.createElement('button')
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'open' })
  const panel = document.createElement('section')
  panel.setAttribute('popover', 'manual')
  panel.setAttribute('role', role)
  root.append(panel)
  document.body.append(anchor, host)
  const show = vi.fn()
  const hide = vi.fn()
  Object.assign(panel, { showPopover: show, hidePopover: hide })
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(700)
  vi.spyOn(panel, 'offsetWidth', 'get').mockReturnValue(250)
  vi.spyOn(panel, 'offsetHeight', 'get').mockReturnValue(200)
  const bounds = vi
    .spyOn(anchor, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(100, 300, 40, 30))
  const dismiss = vi.fn()
  dispose = floatBeside(anchor, panel, dismiss)
  return { anchor, panel, root, show, hide, dismiss, bounds }
}

/** A real mouse also fires `pointermove` when it enters an element. */
function pointer(target: Element, type: string, pointerType = 'mouse') {
  const options = { pointerType, bubbles: true, composed: true }
  target.dispatchEvent(new PointerEvent(type, options))
  if (type === 'pointerenter')
    target.dispatchEvent(new PointerEvent('pointermove', { ...options, movementX: 1 }))
}

function escape(target: EventTarget, options: KeyboardEventInit = {}) {
  return target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      composed: true,
      cancelable: true,
      ...options,
    }),
  )
}

describe('anchored inspection', () => {
  it('starts above its card, over the heading next door, and still points at the card', async () => {
    const { anchor, panel, dismiss } = open()
    dispose?.()
    dispose = floatBeside(anchor, panel, dismiss, anchor, { align: 'start', gap: 12, lift: 44 })
    await flushPromises()
    expect(panel.style.left).toBe('152px')
    expect(panel.style.top).toBe('256px')
    expect(panel.style.getPropertyValue('--m-point-x')).toBe('152px')
    expect(panel.style.getPropertyValue('--m-point-y')).toBe('318px')
    dispose()
    expect(panel.style.getPropertyValue('--m-point-y')).toBe('')
  })

  it('centers beside the opener, flips and stays visible when the row scrolls away', async () => {
    const { bounds, panel, dismiss, show, hide } = open()
    await flushPromises()
    expect(show).toHaveBeenCalledOnce()
    expect(panel.dataset.placement).toBe('right')
    expect(panel.style.left).toBe('148px')
    expect(panel.style.top).toBe('215px')
    bounds.mockReturnValue(new DOMRect(950, -40, 40, 30))
    window.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(panel.dataset.placement).toBe('left')
    expect(panel.style.left).toBe('692px')
    expect(panel.style.top).toBe('12px')
    bounds.mockReturnValue(new DOMRect(1300, 1200, 40, 30))
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(panel.style.left).toBe('738px')
    expect(panel.style.top).toBe('488px')
    expect(dismiss).not.toHaveBeenCalled()
    dispose?.()
    dispose?.()
    expect(hide).toHaveBeenCalledOnce()
    bounds.mockClear()
    window.dispatchEvent(new Event('scroll'))
    expect(bounds).not.toHaveBeenCalled()
  })

  it('discards late positions after switching to a sheet or tearing down', async () => {
    const compact = resizeFixture()
    const { panel } = open()
    compact(true)
    await flushPromises()
    expect(panel.hasAttribute('data-sheet')).toBe(true)
    expect(panel.style.left).toBe('')
    expect(panel.style.top).toBe('')
    expect(panel.dataset.placement).toBeUndefined()
    compact(false)
    await flushPromises()
    expect(panel.hasAttribute('data-sheet')).toBe(false)
    expect(panel.style.left).toBe('148px')
    window.dispatchEvent(new Event('resize'))
    dispose?.()
    compact(true)
    await flushPromises()
    expect(panel.style.left).toBe('')
    expect(panel.style.top).toBe('')
    expect(panel.hasAttribute('data-sheet')).toBe(false)
    expect(panel.dataset.placement).toBeUndefined()
  })

  it('starts on a narrow sheet without positioning or observing the row', async () => {
    resizeFixture()(true)
    const { bounds, panel, show, dismiss } = open()
    await flushPromises()
    expect(show).toHaveBeenCalledOnce()
    expect(panel.hasAttribute('data-sheet')).toBe(true)
    expect(panel.style.length).toBe(0)
    expect(bounds).not.toHaveBeenCalled()
    escape(document)
    expect(dismiss.mock.calls).toEqual([[true]])
  })

  it('switches layouts on browser zoom even without a media change notification', async () => {
    const compact = resizeFixture()
    const { panel, show, hide } = open()
    await flushPromises()
    expect(panel.style.left).toBe('148px')
    compact(true, 'resize')
    await flushPromises()
    expect(panel.hasAttribute('data-sheet')).toBe(true)
    expect(panel.style.left).toBe('')
    expect(panel.style.top).toBe('')
    expect(panel.dataset.placement).toBeUndefined()
    compact(false, 'resize')
    await flushPromises()
    expect(panel.hasAttribute('data-sheet')).toBe(false)
    expect(panel.style.left).toBe('148px')
    expect(show).toHaveBeenCalledOnce()
    expect(hide).not.toHaveBeenCalled()
    dispose?.()
    compact(true, 'resize')
    expect(panel.hasAttribute('data-sheet')).toBe(false)
  })

  it('keeps focus outlines visible after a zoom reflow without shifting ordinary returns', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    const bounds = vi.spyOn(opener, 'getBoundingClientRect')
    bounds.mockReturnValue(new DOMRect(100, window.innerHeight - 44, 60, 44))
    const saved = rememberPosition(opener)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    restorePosition(saved, opener)
    expect(scroll).toHaveBeenLastCalledWith({ left: 0, top: 0, behavior: 'instant' })
    bounds.mockReturnValue(new DOMRect(100, window.innerHeight - 44 + 0.21875, 60, 44))
    restorePosition({ ...saved, viewport: saved.viewport * 2 }, opener)
    expect(document.activeElement).toBe(opener)
    expect(scroll).toHaveBeenLastCalledWith({ left: 0, top: 6.21875, behavior: 'instant' })
  })

  it('can dismiss a hover reading after a native check while protecting text input', () => {
    const { panel, dismiss } = open()
    const input = document.createElement('input')
    document.body.append(input)
    input.type = 'checkbox'
    input.checked = true
    input.focus()
    escape(input)
    expect(dismiss).not.toHaveBeenCalled()
    panel.setAttribute('role', 'tooltip')
    expect(escape(input)).toBe(true)
    expect(document.activeElement).toBe(input)
    expect(input.checked).toBe(true)
    input.type = 'button'
    expect(escape(input)).toBe(true)
    expect(dismiss.mock.calls).toEqual([[true], [true]])
    input.type = 'text'
    escape(input)
    expect(dismiss).toHaveBeenCalledTimes(2)
  })

  it('distinguishes nested panel and anchor controls from outside activation', () => {
    const { anchor, root, panel, dismiss } = open()
    const inside = document.createElement('button')
    const icon = document.createElement('span')
    const outside = document.createElement('input')
    panel.append(inside)
    anchor.append(icon)
    root.append(outside)
    pointer(inside, 'pointerdown')
    pointer(icon, 'pointerdown')
    expect(dismiss).not.toHaveBeenCalled()
    pointer(outside, 'pointerdown', 'touch')
    expect(dismiss.mock.calls).toEqual([[false]])
    dispose?.()
    pointer(document.body, 'pointerdown')
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('leaves Escape to native editors, composition and other dialogs', () => {
    const { root, panel, dismiss } = open()
    const close = document.createElement('button')
    panel.append(close)
    for (const tag of ['input', 'textarea', 'select', 'dialog']) {
      const field = document.createElement(tag)
      root.append(field)
      expect(escape(field)).toBe(true)
    }
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    root.append(editor)
    expect(escape(editor)).toBe(true)
    escape(close, { isComposing: true })
    close.addEventListener('keydown', (event) => event.preventDefault(), { once: true })
    escape(close)
    expect(dismiss).not.toHaveBeenCalled()
    escape(close)
    expect(dismiss.mock.calls).toEqual([[true]])
    dispose?.()
    escape(document)
    expect(dismiss).toHaveBeenCalledOnce()
  })
})

function preview() {
  vi.useFakeTimers()
  const button = document.createElement('button')
  document.body.append(button)
  const show = vi.fn()
  const hide = vi.fn()
  dispose = previewIntent(button, show, hide)
  return { button, show, hide, release: dispose }
}

describe('inspection preview', () => {
  it('extends the grace period only while the pointer approaches the visible preview', () => {
    vi.useFakeTimers()
    const { anchor, panel } = open('tooltip')
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(500, 140, 200, 180))
    const hide = vi.fn()
    const release = previewIntent(anchor, vi.fn(), hide)
    const move = (x: number) =>
      document.dispatchEvent(
        new PointerEvent('pointermove', { pointerType: 'mouse', clientX: x, clientY: 210 }),
      )
    pointer(anchor, 'pointerenter')
    vi.advanceTimersByTime(240)
    anchor.dispatchEvent(
      new PointerEvent('pointerleave', { pointerType: 'mouse', clientX: 120, clientY: 210 }),
    )
    for (const x of [180, 230, 280, 330, 380]) {
      vi.advanceTimersByTime(145)
      move(x)
    }
    expect(hide).not.toHaveBeenCalled()
    move(210)
    vi.advanceTimersByTime(400)
    expect(hide).toHaveBeenCalledOnce()
    release()
  })

  it('waits longer for a pointer that leaves towards the preview than for any other', () => {
    vi.useFakeTimers()
    const { anchor, panel } = open('tooltip')
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(500, 140, 200, 180))
    const hide = vi.fn()
    const release = previewIntent(anchor, vi.fn(), hide)
    const leave = (from: number) => {
      hide.mockClear()
      const at = (clientX: number) => ({ pointerType: 'mouse', clientX, clientY: 210 })
      pointer(anchor, 'pointerenter')
      vi.advanceTimersByTime(240)
      anchor.dispatchEvent(new PointerEvent('pointermove', at(from)))
      anchor.dispatchEvent(new PointerEvent('pointerleave', at(120)))
      vi.advanceTimersByTime(250)
    }
    leave(132)
    expect(hide).toHaveBeenCalledOnce()
    leave(108)
    expect(hide).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60)
    expect(hide).toHaveBeenCalledOnce()
    release()
  })

  it('retires crossing listeners and timers with the trigger', () => {
    vi.useFakeTimers()
    const { anchor, panel } = open('tooltip')
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(500, 140, 200, 180))
    const hide = vi.fn()
    const release = previewIntent(anchor, vi.fn(), hide)
    pointer(anchor, 'pointerenter')
    vi.advanceTimersByTime(240)
    pointer(anchor, 'pointerleave')
    release()
    document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 50 }))
    vi.advanceTimersByTime(500)
    expect(hide).not.toHaveBeenCalled()
  })

  it('waits for mouse intent and allows time to cross the gap', () => {
    const { button, show, hide } = preview()
    pointer(button, 'pointerenter')
    vi.advanceTimersByTime(239)
    expect(show).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(show).toHaveBeenCalledOnce()
    pointer(button, 'pointerleave')
    vi.advanceTimersByTime(199)
    expect(hide).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(hide).toHaveBeenCalledOnce()
  })

  it('swaps sooner while a player browses from card to card', () => {
    const first = preview()
    const second = preview()
    pointer(first.button, 'pointerenter')
    vi.advanceTimersByTime(240)
    pointer(first.button, 'pointerleave')
    vi.advanceTimersByTime(40)
    pointer(second.button, 'pointerenter')
    vi.advanceTimersByTime(150)
    expect(second.show).toHaveBeenCalledOnce()
    // The first preview stays until the second one replaces it, so nothing flickers.
    expect(first.hide).not.toHaveBeenCalled()
    first.release()
  })

  it('leaves a resting pointer alone while the page moves under it', () => {
    const { button, show } = preview()
    const send = (type: string, movementY = 0) =>
      button.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', movementY }))
    // Scrolling brought the control under the pointer. The mouse didn't move.
    send('pointerenter')
    send('pointermove')
    vi.advanceTimersByTime(800)
    expect(show).not.toHaveBeenCalled()
    send('pointermove', 2)
    vi.advanceTimersByTime(240)
    expect(show).toHaveBeenCalledOnce()
    // More movement on the same control doesn't open the preview again.
    send('pointermove', 5)
    vi.advanceTimersByTime(400)
    expect(show).toHaveBeenCalledOnce()
  })

  it('shows on visible focus, stays during hover and cancels pending hides on return', () => {
    const { button, show, hide } = preview()
    button.focus()
    expect(show).toHaveBeenCalledOnce()
    pointer(button, 'pointerenter')
    button.blur()
    vi.advanceTimersByTime(250)
    expect(hide).not.toHaveBeenCalled()
    pointer(button, 'pointerleave')
    vi.advanceTimersByTime(100)
    button.focus()
    vi.advanceTimersByTime(250)
    expect(hide).not.toHaveBeenCalled()
    button.blur()
    vi.advanceTimersByTime(200)
    expect(hide).toHaveBeenCalledOnce()
  })

  it('ignores touch, pen and compact views, including a resize during hover', () => {
    const compact = resizeFixture()
    const { button, show } = preview()
    for (const type of ['touch', 'pen']) {
      pointer(button, 'pointerenter', type)
      vi.advanceTimersByTime(250)
    }
    pointer(button, 'pointerenter')
    compact(true)
    vi.advanceTimersByTime(250)
    pointer(button, 'pointerenter')
    button.focus()
    vi.advanceTimersByTime(250)
    expect(show).not.toHaveBeenCalled()
  })

  it('cancels a pending preview on departure, activation or unmount', () => {
    const { button, show, hide } = preview()
    for (const event of ['pointerleave', 'pointerdown']) {
      pointer(button, 'pointerenter')
      pointer(button, event)
      vi.advanceTimersByTime(300)
    }
    pointer(button, 'pointerenter')
    dispose?.()
    button.focus()
    vi.advanceTimersByTime(300)
    expect(show).not.toHaveBeenCalled()
    expect(hide).not.toHaveBeenCalled()
  })

  it('ignores focus without a visible ring and drops a queued hide when a row is replaced', () => {
    const { button, show, hide } = preview()
    button.dispatchEvent(new FocusEvent('focus'))
    expect(show).not.toHaveBeenCalled()
    button.focus()
    expect(show).toHaveBeenCalledOnce()
    button.blur()
    button.replaceWith(document.createElement('button'))
    dispose?.()
    vi.advanceTimersByTime(300)
    expect(hide).not.toHaveBeenCalled()
  })
})
