import { shallowRef } from 'vue'
import { selectionNotices } from '../adapters/items'
import { Changes, type Surface } from './dom'
import { opensAsSheet } from './floating'

export interface Notice {
  /** The game's own words about the selection, including rows this page does not show. */
  text: string
  review: (() => void) | null
}

export interface Edge {
  left: number
  right: number
  bottom: number
}

/**
 * Keep the native action pane in reach while something is checked. The pane,
 * its fields and its position in the form are the game's. Only a tray with the
 * checked gear goes in front, and only CSS holds the pane at the lower edge.
 */
export function createDock(
  form: HTMLFormElement,
  tray: Surface,
  changes: Changes,
  onNoticeChange: () => void,
) {
  const { signal } = changes.abort
  const pane = form.querySelector<HTMLElement>(':scope > .inventory_action_pane')
  const root = form.ownerDocument.documentElement
  const notices = selectionNotices(form)
  const notice = shallowRef<Notice>({ text: '', review: null })
  /** On a small screen only the tray stays in view. */
  const tucked = shallowRef(false)
  /** The player has the game's own controls out, above the tray. */
  const unfolded = shallowRef(false)
  /** Where a sheet above the dock may open, in window pixels. */
  const edge = shallowRef<Edge>({ left: 0, right: 0, bottom: 0 })
  let raised: Changes | undefined
  let size = new Changes()
  let checked = 0
  let sheet = 0
  let covering = false

  const host = changes.own(tray.host)
  changes.mark(host, 'item-scope')
  host.hidden = true
  // These controls are ours. A click must not reach a handler the game keeps on its form.
  host.addEventListener('click', (event) => event.stopPropagation(), { signal })
  pane?.prepend(host)
  // The game's list of actions has no name of its own. Its first line says what it is.
  for (const list of pane?.querySelectorAll<HTMLSelectElement>(
    '.inventory_action_selector select',
  ) ?? []) {
    const words = list.querySelector('option[value=""]')?.textContent?.trim()
    if (!list.labels.length && !list.hasAttribute('aria-labelledby'))
      changes.supply(list, 'aria-label', words || 'Inventory actions')
  }

  function read() {
    const active = notices
      .map(({ element, text }) => ({ element, text: text() }))
      .filter(({ text }) => text.length > 0)
    let target: HTMLElement | undefined
    for (const { element } of active) {
      target ??= Array.from(
        element.querySelectorAll<HTMLElement>(
          'a[href], button:enabled, input:enabled, select:enabled',
        ),
      ).find((control) => control.checkVisibility())
    }
    const text = active.map((entry) => entry.text).join(' ')
    if (text === notice.value.text && !!target === !!notice.value.review) return
    notice.value = { text, review: target ? () => target.focus() : null }
  }

  /** Let the tray stay and the rest of a tall pane rest below the edge. Read sizes, never styles. */
  function measure() {
    if (!raised || !pane) {
      size.close()
      size = new Changes()
      if (edge.value.bottom) edge.value = { left: 0, right: 0, bottom: 0 }
      return
    }
    const { top, height } = pane.getBoundingClientRect()
    const strip = host.getBoundingClientRect().bottom - top
    // One row of controls always stays. More than that may take a quarter of a larger window. A
    // phone keeps them behind their key, because a chosen action adds its own fields to them.
    const tall = height > (opensAsSheet() ? 88 : Math.max(88, innerHeight * 0.24))
    const { activeElement } = form.ownerDocument
    // Fields that arrive with a choice never fold away under the hand that made it.
    if (tall && !tucked.value && pane.contains(activeElement) && !host.contains(activeElement))
      unfolded.value = true
    tucked.value = tall
    if (!tall) unfolded.value = false
    const below = tucked.value && !unfolded.value ? Math.max(0, Math.round(height - strip)) : 0
    const covered = String(Math.ceil(height - below + sheet))
    if (pane.dataset.meridianBelow !== String(below) || root.dataset.meridianDock !== covered) {
      size.close()
      size = new Changes()
      size.mark(pane, 'below', String(below))
      if (unfolded.value) size.mark(pane, 'unfolded')
      size.mark(root, 'dock', covered)
    }
    follow()
    if (covering && strip > 0) uncover(pane)
  }

  /** At the end of the page the dock rests above the footer, and an open sheet goes with it. */
  function follow() {
    if (!raised || !pane) return
    const { top, left, right } = pane.getBoundingClientRect()
    const next = { left, right: root.clientWidth - right, bottom: Math.max(0, innerHeight - top) }
    const now = edge.value
    if (now.left !== next.left || now.right !== next.right || now.bottom !== next.bottom)
      edge.value = next
  }

  // Only move the page if the dock would cover the control that raised it.
  function uncover(edge: HTMLElement) {
    covering = false
    const row = form.ownerDocument.activeElement?.closest('tr')
    if (!row || !form.contains(row)) return
    if (row.getBoundingClientRect().bottom > edge.getBoundingClientRect().top)
      row.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }

  function render() {
    const show = checked > 0 || !!notice.value.text
    host.hidden = !show
    if (show === !!raised) return
    raised?.close()
    raised = undefined
    unfolded.value = false
    if (show && pane) {
      raised = new Changes()
      raised.mark(pane, 'docked')
    }
    covering = show
    // The pane reports its new size once, after the tray has drawn its gear.
    if (!sizes) measure()
  }

  /** The controls come out above the tray, so the key that called them stays where it was pressed. */
  function unfold(open: boolean) {
    if (unfolded.value === open) return
    unfolded.value = open
    refit()
  }

  pane?.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !unfolded.value) return
      event.stopPropagation()
      unfold(false)
      tray.container.querySelector<HTMLElement>('.to-actions')?.focus({ preventScroll: true })
    },
    { signal },
  )
  // The keyboard reaches a folded control before the eye does. It comes out for it.
  pane?.addEventListener(
    'focusin',
    ({ target }) => {
      if (tucked.value && target instanceof Node && !host.contains(target)) unfold(true)
    },
    { signal },
  )
  // A press on the list puts them away. A sheet that stands on the dock must not move under a hand.
  form.ownerDocument.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!unfolded.value || !(target instanceof Element) || pane?.contains(target)) return
      const own = target.closest('[data-meridian-owned]')
      if (!own || own.closest('tr')) unfold(false)
    },
    { signal, capture: true },
  )

  /** Another window can give the pane a single row again. Decide from its natural size. */
  function refit() {
    size.close()
    size = new Changes()
    measure()
  }

  // A receipt floats above the dock for as long as it takes to read, or to rest a pointer on it.
  const refusal = '.warning, .error, [role="alert"]'
  const receipts = new Map<Element, Animation>()
  let spent = new Changes()
  function show(receipt: HTMLElement) {
    receipts.get(receipt)?.cancel()
    spent.close()
    spent = new Changes()
    if (!receipt.textContent?.trim() || !receipt.animate) return
    // A refusal stays until the next answer.
    if (receipt.matches(refusal) || receipt.querySelector(refusal)) return
    const stay = receipt.animate({}, { duration: 7000 })
    receipts.set(receipt, stay)
    stay.addEventListener('finish', () => spent.mark(receipt, 'spent'))
  }
  for (const receipt of pane?.querySelectorAll('output') ?? []) {
    const watch = new MutationObserver(() => show(receipt))
    watch.observe(receipt, { childList: true, characterData: true, subtree: true })
    receipt.addEventListener('pointerenter', () => receipts.get(receipt)?.pause(), { signal })
    receipt.addEventListener('pointerleave', () => receipts.get(receipt)?.play(), { signal })
    signal.addEventListener('abort', () => watch.disconnect(), { once: true })
  }

  const observer = new MutationObserver(() => {
    read()
    render()
    // A native bulk action can set checked properties without firing change events.
    onNoticeChange()
  })
  for (const { element } of notices) {
    observer.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'style', 'aria-hidden', 'disabled'],
    })
  }
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  sizes?.observe(host)
  if (pane) sizes?.observe(pane)
  window.addEventListener('resize', refit, { signal })
  window.addEventListener('scroll', follow, { signal, passive: true })
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      sizes?.disconnect()
      for (const stay of receipts.values()) stay.cancel()
      spent.close()
      size.close()
      raised?.close()
    },
    { once: true },
  )
  read()
  render()

  return {
    notice,
    tucked,
    unfolded,
    edge,
    tray: tray.container,
    /** A sheet on the dock hides more of the list. Keep focus and jumps clear of it. */
    cover(height: number) {
      sheet = height
      measure()
    },
    /** The number of checks on this page, including rows a filter hides. */
    show(count: number) {
      checked = count
      render()
    },
    openActions() {
      unfold(!unfolded.value)
      if (!unfolded.value) return
      const controls = pane?.querySelectorAll<HTMLElement>('select, input, button, textarea')
      Array.from(controls ?? [])
        .find((control) => control.checkVisibility() && !control.matches(':disabled'))
        ?.focus({ preventScroll: true })
    },
  }
}
