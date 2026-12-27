import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom'

const sheetQuery = '(width <= 600px)'
const previews = new WeakMap<HTMLElement, { panel: HTMLElement; signal: AbortSignal }>()
const escapeOwners =
  'input, textarea, select, [contenteditable], [role="textbox"], [role="searchbox"], ' +
  '[role="combobox"], dialog, [role="dialog"], [role="alertdialog"]'

/** Leave the native form and other dialogs in charge of their own Escape key. */
function handlesEscape(event: KeyboardEvent, panel: HTMLElement): boolean {
  for (const target of event.composedPath()) {
    if (target === panel) break
    // A hover preview can appear while a previous selection still has focus.
    if (
      target instanceof HTMLInputElement &&
      (target.type === 'checkbox' || target.type === 'button') &&
      panel.getAttribute('role') === 'tooltip'
    )
      continue
    if (target instanceof Element && target.matches(escapeOwners)) return true
  }
  return false
}

/** A manual popover escapes the manifest's clipping without moving its shadow content. */
export function floatBeside(
  anchor: HTMLElement,
  panel: HTMLElement,
  dismiss: (restore: boolean) => void,
  reference: HTMLElement = anchor,
): () => void {
  const listeners = new AbortController()
  const { signal } = listeners
  const sheet = window.matchMedia?.(sheetQuery)
  const middleware = [
    offset(8),
    flip(({ rects, placement }) => ({
      padding: 12,
      crossAxis: false,
      // When neither side fits, use the larger vertical gap. A taller pinned
      // reading must not cause another flip back onto the shelf.
      mainAxis: placement === 'right' || placement === 'left',
      fallbackPlacements:
        reference === anchor
          ? ['left']
          : rects.reference.y + rects.reference.height / 2 > window.innerHeight / 2 + 1
            ? ['left', 'top']
            : ['left', 'bottom'],
    })),
    // Let long readings scroll within the space above/below the item before
    // allowing a very short window to shift the panel over its source.
    size({
      padding: 12,
      apply({ availableHeight, placement }) {
        if (signal.aborted || compact) return
        if (placement === 'top' || placement === 'bottom')
          panel.style.setProperty('--m-reading-space', `${availableHeight}px`)
        else panel.style.removeProperty('--m-reading-space')
      },
    }),
    shift({ padding: 12, crossAxis: true }),
  ]
  let stop: (() => void) | undefined
  let revision = 0
  let compact: boolean | undefined

  function position() {
    if (signal.aborted || compact) return
    const request = ++revision
    const current = () => request === revision && anchor.isConnected && panel.isConnected
    computePosition(reference, panel, { strategy: 'fixed', placement: 'right', middleware })
      .then(({ x, y, placement }) => {
        if (!current()) return
        panel.style.left = `${x}px`
        panel.style.top = `${y}px`
        panel.dataset.placement = placement
      })
      .catch(() => {
        if (current()) dismiss(false)
      })
  }

  function reset() {
    ++revision
    stop?.()
    stop = undefined
    panel.style.removeProperty('left')
    panel.style.removeProperty('top')
    panel.style.removeProperty('--m-reading-space')
    delete panel.dataset.placement
  }

  function arrange() {
    const next = !!sheet?.matches
    if (next === compact) return
    compact = next
    reset()
    panel.toggleAttribute('data-sheet', compact)
    if (!compact) stop = autoUpdate(reference, panel, position)
  }

  panel.showPopover?.()
  if (panel.getAttribute('role') === 'tooltip') previews.set(anchor, { panel, signal })
  arrange()
  sheet?.addEventListener('change', arrange, { signal })
  // Browser zoom can change the CSS viewport before the query's change event.
  window.addEventListener('resize', arrange, { signal })
  panel.ownerDocument.addEventListener(
    'pointerdown',
    (event) => {
      const path = event.composedPath()
      if (!path.includes(panel) && !path.includes(anchor)) dismiss(false)
    },
    { capture: true, signal },
  )
  panel.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (!handlesEscape(event, panel)) dismiss(true)
    },
    { signal },
  )

  return () => {
    if (signal.aborted) return
    listeners.abort()
    if (previews.get(anchor)?.signal === signal) previews.delete(anchor)
    reset()
    panel.removeAttribute('data-sheet')
    if (panel.isConnected && panel.hasAttribute('popover')) panel.hidePopover?.()
  }
}

/** Watch only the crossing. An invisible bridge would intercept the game's controls. */
function crossing(trigger: HTMLElement, exit: PointerEvent, advance: () => void) {
  const preview = previews.get(trigger)
  if (!preview || preview.panel.getAttribute('role') !== 'tooltip') return
  const { panel, signal } = preview
  const { top, bottom, left, right } = panel.getBoundingClientRect()
  function distance({ clientX: x, clientY: y }: PointerEvent) {
    return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
  }
  let closest = distance(exit)
  if (!closest) return

  const stop = () => panel.ownerDocument.removeEventListener('pointermove', move, true)
  function move(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const gap = distance(event)
    if (!gap || event.buttons || gap > closest + 8) return stop()
    if (gap < closest) {
      closest = gap
      advance()
    }
  }
  panel.ownerDocument.addEventListener('pointermove', move, {
    capture: true,
    passive: true,
    signal,
  })
  return stop
}

/** Give the pointer time to cross the gap from the trigger to its preview. */
export function previewIntent(
  trigger: HTMLElement,
  show: () => void,
  hide: () => void,
): () => void {
  const listeners = new AbortController()
  const { signal } = listeners
  let timer: number | undefined
  let hovered = false
  let focused = false
  let revealed = false
  let stopCrossing: (() => void) | undefined
  function cancel() {
    window.clearTimeout(timer)
    stopCrossing?.()
    stopCrossing = undefined
  }

  function reveal() {
    if (!trigger.isConnected || window.matchMedia?.(sheetQuery).matches) return
    revealed = true
    show()
  }

  function leave(event?: PointerEvent) {
    if (focused || hovered) return
    cancel()
    if (!revealed) return
    let approaching = false
    if (event)
      stopCrossing = crossing(trigger, event, () => {
        approaching = true
      })
    function check() {
      if (approaching) {
        approaching = false
        timer = window.setTimeout(check, 200)
        return
      }
      cancel()
      revealed = false
      hide()
    }
    timer = window.setTimeout(check, 200)
  }

  function enter(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.buttons || window.matchMedia?.(sheetQuery).matches)
      return
    hovered = true
    cancel()
    if (!focused) timer = window.setTimeout(reveal, 240)
  }

  function exit(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !hovered) return
    hovered = false
    leave(event)
  }

  function focus() {
    if (!trigger.matches(':focus-visible') || window.matchMedia?.(sheetQuery).matches) return
    focused = true
    cancel()
    reveal()
  }

  function blur() {
    if (!focused) return
    focused = false
    leave()
  }

  trigger.addEventListener('pointerenter', enter, { signal })
  trigger.addEventListener('pointerleave', exit, { signal })
  trigger.addEventListener('focus', focus, { signal })
  trigger.addEventListener('blur', blur, { signal })
  trigger.addEventListener('pointerdown', cancel, { signal })

  return () => {
    listeners.abort()
    cancel()
  }
}
