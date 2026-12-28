import { shallowRef } from 'vue'
import { selectionNotices } from '../adapters/items'
import { Changes, type Surface } from './dom'
import { opensAsSheet } from './floating'

export interface Notice {
  /** The game's own message about the selection. It can include rows that aren't on this page. */
  text: string
  review: (() => void) | null
}

export interface Edge {
  left: number
  right: number
  bottom: number
}

/**
 * Keep the game's action pane at the lower edge of the window while something is checked. The pane
 * keeps its fields and its position in the form. Meridian adds a tray with the checked items before
 * it.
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
  /** True when the pane is too tall, so only the tray stays in view. */
  const tucked = shallowRef(false)
  /** True while the player has the game's controls open above the tray. */
  const unfolded = shallowRef(false)
  /** Free area for a sheet above the dock, in window pixels. */
  const edge = shallowRef<Edge>({ left: 0, right: 0, bottom: 0 })
  let raised: Changes | undefined
  let size = new Changes()
  let checked = 0
  let sheet = 0
  let covering = false

  const host = changes.own(tray.host)
  changes.mark(host, 'item-scope')
  host.hidden = true
  // Our controls must not trigger click handlers that the game keeps on its form.
  host.addEventListener('click', (event) => event.stopPropagation(), { signal })
  pane?.prepend(host)
  // The game's action list has no label. Use the text of its empty option.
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

  /** Fold the part of a tall pane that is below the tray. Sizes are read only. */
  function measure() {
    if (!raised || !pane) {
      size.close()
      size = new Changes()
      if (edge.value.bottom) edge.value = { left: 0, right: 0, bottom: 0 }
      return
    }
    const { top, height } = pane.getBoundingClientRect()
    const strip = host.getBoundingClientRect().bottom - top
    // 88px fits one row of controls. A larger window may give the pane up to 24% of its height. On
    // a phone the limit stays, because a chosen action adds fields.
    const tall = height > (opensAsSheet() ? 88 : Math.max(88, innerHeight * 0.24))
    const { activeElement } = form.ownerDocument
    // Don't fold the pane while a control in it has the focus.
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

  /** At the end of the page the dock moves up with the footer. An open sheet follows it. */
  function follow() {
    if (!raised || !pane) return
    const { top, left, right } = pane.getBoundingClientRect()
    const next = { left, right: root.clientWidth - right, bottom: Math.max(0, innerHeight - top) }
    const now = edge.value
    if (now.left !== next.left || now.right !== next.right || now.bottom !== next.bottom)
      edge.value = next
  }

  // Scroll only when the dock would cover the row that has the focus.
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
    // With a ResizeObserver, `measure` runs once the tray has drawn its items.
    if (!sizes) measure()
  }

  /** Show or fold the game's controls. They open above the tray, so its keys don't move. */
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
  // The keyboard can reach a folded control. Open the pane for it.
  pane?.addEventListener(
    'focusin',
    ({ target }) => {
      if (tucked.value && target instanceof Node && !host.contains(target)) unfold(true)
    },
    { signal },
  )
  // A press on the list folds the controls. A press on our own panels doesn't, because an open
  // sheet would move.
  form.ownerDocument.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!unfolded.value || !(target instanceof Element) || pane?.contains(target)) return
      const own = target.closest('[data-meridian-owned]')
      if (!own || own.closest('tr')) unfold(false)
    },
    { signal, capture: true },
  )

  /** Measure again without our own marks, because they change the height of the pane. */
  function refit() {
    size.close()
    size = new Changes()
    measure()
  }

  // The game's answer to an action floats above the dock for seven seconds. It stays while the
  // pointer is on it.
  const refusal = '.warning, .error, [role="alert"]'
  const receipts = new Map<Element, Animation>()
  let spent = new Changes()
  function show(receipt: HTMLElement) {
    receipts.get(receipt)?.cancel()
    spent.close()
    spent = new Changes()
    if (!receipt.textContent?.trim() || !receipt.animate) return
    // An error stays until the next answer.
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
    // The game's bulk actions can set `checked` without a change event.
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
    /** Height of a sheet above the dock. Focus and jumps keep clear of it. */
    cover(height: number) {
      sheet = height
      measure()
    },
    /** Number of checks on this page, including rows hidden by a filter. */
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
