import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
  size,
  type Placement,
  type Side,
} from '@floating-ui/dom'

const sheetQuery = '(width <= 600px)'
/** On a phone a reading takes the lower part of the window instead of a place beside its card. */
export const opensAsSheet = () => window.matchMedia?.(sheetQuery).matches ?? false

const previews = new WeakMap<HTMLElement, { panel: HTMLElement; signal: AbortSignal }>()
const escapeOwners =
  'input, textarea, select, [contenteditable], [role="textbox"], [role="searchbox"], ' +
  '[role="combobox"], dialog, [role="dialog"], [role="alertdialog"]'

/** An open popover of the game's own closes first. Meridian keeps its own in shadow roots. */
export function gamePopoverOpen(): boolean {
  for (const panel of document.querySelectorAll('[popover]'))
    if (panel.matches(':popover-open')) return true
  return false
}

/** Leave the native form and other dialogs in charge of their own Escape key. */
function handlesEscape(event: KeyboardEvent, panel: HTMLElement): boolean {
  if (gamePopoverOpen()) return true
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

export interface Berth {
  /** Line up both top edges, so a preview grows downward into the pinned reading. */
  align?: 'start'
  /** Take the width of the card, within these limits. */
  width?: readonly [least: number, most: number]
  /** Stay clear of what lies outside this element, such as the rail. */
  within?: Element
  /** Stay below this edge, in window pixels. The controls above it can turn the reading. */
  below?: () => number
  /** Open below the row instead, clear of what stands before this part of it. */
  under?: Element
  gap?: number
  /** Start this much above the card, over the heading of the place next door. */
  lift?: number
}

/** A manual popover escapes the manifest's clipping without moving its shadow content. */
export function floatBeside(
  anchor: HTMLElement,
  panel: HTMLElement,
  dismiss: (restore: boolean) => void,
  reference: HTMLElement = anchor,
  { align, width, within, below, under, gap = 8, lift = 0 }: Berth = {},
): (keepOpen?: boolean) => void {
  const listeners = new AbortController()
  const { signal } = listeners
  const sheet = window.matchMedia?.(sheetQuery)
  // A reading may cover the list but never the checked gear and its actions.
  const clear = () => {
    const dock = within?.querySelector('[data-meridian-docked]')?.getBoundingClientRect()
    return {
      top: Math.max(12, (below?.() ?? 0) + 6),
      left: Math.max(12, (within?.getBoundingClientRect().left ?? 0) + 8),
      right: 12,
      bottom: Math.max(
        12 + Number(document.documentElement.dataset.meridianDock ?? 0),
        // At the end of the page the dock stands above the footer.
        dock?.height ? innerHeight - dock.top + 8 : 0,
      ),
    }
  }
  // From a shared top edge a preview grows downward into the pinned reading.
  const beside = (side: Side): Placement => (align ? `${side}-${align}` : side)
  const middleware = [
    offset(({ placement, rects }) =>
      under
        ? {
            mainAxis: 4,
            // The key that opened it stays right above it, so a hand goes straight down into it.
            crossAxis:
              Math.max(
                under.getBoundingClientRect().left,
                anchor.getBoundingClientRect().right - rects.floating.width,
              ) - reference.getBoundingClientRect().left,
          }
        : { mainAxis: gap, crossAxis: /^(left|right)/.test(placement) ? -lift : 0 },
    ),
    flip(({ rects, placement }) => ({
      padding: clear(),
      crossAxis: false,
      // When neither side fits, use the larger vertical gap. A taller pinned
      // reading must not cause another flip back onto the shelf.
      mainAxis: !!under || placement.startsWith('right') || placement.startsWith('left'),
      fallbackPlacements: under
        ? [beside('top')]
        : reference === anchor
          ? [beside('left')]
          : rects.reference.y + rects.reference.height / 2 > window.innerHeight / 2 + 1
            ? [beside('left'), beside('top')]
            : [beside('left'), beside('bottom')],
    })),
    // Let long readings scroll within the space above/below the item before
    // allowing a very short window to shift the panel over its source.
    size(() => ({
      padding: clear(),
      apply({ availableHeight, placement }) {
        if (signal.aborted || compact) return
        const stacked = placement.startsWith('top') || placement.startsWith('bottom')
        // With little height the picture steps back first. What to do next stays in view.
        panel.toggleAttribute('data-tight', stacked && availableHeight < 420)
        if (stacked) panel.style.setProperty('--m-reading-space', `${availableHeight}px`)
        else if (below) {
          const { top, bottom } = clear()
          panel.style.setProperty('--m-reading-space', `${innerHeight - top - bottom}px`)
        } else panel.style.removeProperty('--m-reading-space')
      },
    })),
    shift(() => ({ padding: clear(), crossAxis: true })),
  ]
  let stop: (() => void) | undefined
  let revision = 0
  let compact: boolean | undefined

  function position() {
    if (signal.aborted || compact) return
    const request = ++revision
    if (width) {
      const [least, most] = width
      const card = reference.getBoundingClientRect().width
      panel.style.width = `${under ? most : Math.min(most, Math.max(least, card))}px`
    }
    const current = () => request === revision && anchor.isConnected && panel.isConnected
    computePosition(reference, panel, {
      strategy: 'fixed',
      placement: beside(under ? 'bottom' : 'right'),
      middleware,
    })
      .then(({ x, y, placement }) => {
        if (!current()) return
        panel.style.left = `${x}px`
        panel.style.top = `${y}px`
        panel.dataset.placement = placement.replace(/-.*/, '')
        point(x, y)
      })
      .catch(() => {
        if (current()) dismiss(false)
      })
  }

  /** A reading points at its card, wherever the window made room for it. */
  function point(x: number, y: number) {
    const { top } = reference.getBoundingClientRect()
    const level = Math.min(Math.max(top + 18, y + 18), y + panel.offsetHeight - 18)
    const edge = panel.dataset.placement === 'left' ? x + panel.offsetWidth : x
    panel.style.setProperty('--m-point-x', `${edge}px`)
    panel.style.setProperty('--m-point-y', `${level}px`)
  }

  function reset() {
    ++revision
    stop?.()
    stop = undefined
    panel.style.removeProperty('left')
    panel.style.removeProperty('top')
    panel.style.removeProperty('width')
    panel.removeAttribute('data-tight')
    for (const name of ['--m-reading-space', '--m-point-x', '--m-point-y'])
      panel.style.removeProperty(name)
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

  if (!panel.matches(':popover-open')) panel.showPopover?.()
  if (panel.getAttribute('role') === 'tooltip') previews.set(anchor, { panel, signal })
  arrange()
  sheet?.addEventListener('change', arrange, { signal })
  // Browser zoom can change the CSS viewport before the query's change event.
  window.addEventListener('resize', arrange, { signal })
  panel.ownerDocument.addEventListener(
    'pointerdown',
    (event) => {
      const path = event.composedPath()
      // The steps through a set of cards belong to the reading they turn.
      const stepping = path.some(
        (node) => node instanceof Element && node.matches('.warning-steps'),
      )
      if (!path.includes(panel) && !path.includes(anchor) && !stepping) dismiss(false)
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

  // A panel that only moves to another card stays open, and the focus inside it survives.
  return (keepOpen = false) => {
    if (signal.aborted) return
    listeners.abort()
    if (previews.get(anchor)?.signal === signal) previews.delete(anchor)
    reset()
    panel.removeAttribute('data-sheet')
    if (!keepOpen && panel.isConnected && panel.hasAttribute('popover')) panel.hidePopover?.()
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

/** Scrolling and jumps carry the gear under a pointer that rests. */
const resting = ({ movementX, movementY }: PointerEvent) => movementX === 0 && movementY === 0

/** Give the pointer time to cross the gap from the trigger to its preview. */
// While a player browses from card to card, the next preview takes the place of the last one.
// A pointer on its way into the open preview is not browsing.
let lastLeft = -Infinity
let lastApproach = -Infinity
const browsing = () => performance.now() - lastLeft < 260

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
    lastLeft = performance.now()
    let approaching = false
    if (event)
      stopCrossing = crossing(trigger, event, () => {
        approaching = true
        lastApproach = performance.now()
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

  /** A preview answers a hand that moves, never a page that moves under it. */
  function wake(event: PointerEvent) {
    if (resting(event)) return
    trigger.removeEventListener('pointermove', wake)
    if (!hovered || focused || event.buttons) return
    const quick = browsing()
    timer = window.setTimeout(() => {
      if (quick && performance.now() - lastApproach > 400) reveal()
      else timer = window.setTimeout(reveal, 90)
    }, 150)
  }

  function enter(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.buttons || window.matchMedia?.(sheetQuery).matches)
      return
    hovered = true
    cancel()
    trigger.addEventListener('pointermove', wake, { signal, passive: true })
    wake(event)
  }

  function exit(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !hovered) return
    hovered = false
    trigger.removeEventListener('pointermove', wake)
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
    lastLeft = lastApproach = -Infinity
  }
}
