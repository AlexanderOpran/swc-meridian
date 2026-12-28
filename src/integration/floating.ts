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
/** On a phone a detail panel opens as a sheet at the bottom of the window. */
export const opensAsSheet = () => window.matchMedia?.(sheetQuery).matches ?? false

const previews = new WeakMap<HTMLElement, { panel: HTMLElement; signal: AbortSignal }>()
const escapeOwners =
  'input, textarea, select, [contenteditable], [role="textbox"], [role="searchbox"], ' +
  '[role="combobox"], dialog, [role="dialog"], [role="alertdialog"]'

/**
 * True while one of the game's own popovers is open, because Escape closes that one first.
 * Meridian's are in shadow roots, so this query doesn't find them.
 */
export function gamePopoverOpen(): boolean {
  for (const panel of document.querySelectorAll('[popover]'))
    if (panel.matches(':popover-open')) return true
  return false
}

/** True when Escape belongs to something else: a form field, a dialog or a popover of the game. */
function handlesEscape(event: KeyboardEvent, panel: HTMLElement): boolean {
  if (gamePopoverOpen()) return true
  for (const target of event.composedPath()) {
    if (target === panel) break
    // A checkbox or button can keep the focus while a hover
    // preview is open. Escape still closes it.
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
  /** Aligns the top edges, so a preview grows downward when it turns into the full panel. */
  align?: 'start'
  /** Takes the width of the card, within these limits in pixels. */
  width?: readonly [least: number, most: number]
  /** Keeps the panel right of this element's left edge and above the dock inside it. */
  within?: Element
  /** Keeps the panel below this edge, in window pixels. The controls above it stay usable. */
  below?: () => number
  /** Opens the panel below the row, no further left than this part of it. */
  under?: Element
  gap?: number
  /** Starts the panel this many pixels above the card. */
  lift?: number
}

/**
 * Places a panel beside its card and returns a function that lets go of it. A manual popover sits
 * in the top layer, so no scroll container cuts it off.
 */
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
  // A panel can cover the list, but never the checked items and their actions.
  const clear = () => {
    const dock = within?.querySelector('[data-meridian-docked]')?.getBoundingClientRect()
    return {
      top: Math.max(12, (below?.() ?? 0) + 6),
      left: Math.max(12, (within?.getBoundingClientRect().left ?? 0) + 8),
      right: 12,
      bottom: Math.max(
        12 + Number(document.documentElement.dataset.meridianDock ?? 0),
        // At the end of the page the dock is above the footer, not at the edge of the window.
        dock?.height ? innerHeight - dock.top + 8 : 0,
      ),
    }
  }
  const beside = (side: Side): Placement => (align ? `${side}-${align}` : side)
  const middleware = [
    offset(({ placement, rects }) =>
      under
        ? {
            mainAxis: 4,
            // Keep the button that opened the panel right above it, so
            // the pointer can move straight down.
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
      // When neither side fits, use the larger vertical space. A taller
      // panel must not flip back over the list.
      mainAxis: !!under || placement.startsWith('right') || placement.startsWith('left'),
      fallbackPlacements: under
        ? [beside('top')]
        : reference === anchor
          ? [beside('left')]
          : rects.reference.y + rects.reference.height / 2 > window.innerHeight / 2 + 1
            ? [beside('left'), beside('top')]
            : [beside('left'), beside('bottom')],
    })),
    // Limit a long panel to the space above or below the item, so it
    // scrolls before it is shifted over the item.
    size(() => ({
      padding: clear(),
      apply({ availableHeight, placement }) {
        if (signal.aborted || compact) return
        const stacked = placement.startsWith('top') || placement.startsWith('bottom')
        // With little height the picture shrinks first, so the actions stay visible.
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

  /** Puts the panel's pointer level with its card, wherever the panel was placed. */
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
  // Browser zoom can change the viewport before the media query fires its change event.
  window.addEventListener('resize', arrange, { signal })
  panel.ownerDocument.addEventListener(
    'pointerdown',
    (event) => {
      const path = event.composedPath()
      // The buttons that step through several cards belong to this panel.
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

  // With `keepOpen` the panel moves to another card without closing, so it keeps the focus.
  return (keepOpen = false) => {
    if (signal.aborted) return
    listeners.abort()
    if (previews.get(anchor)?.signal === signal) previews.delete(anchor)
    reset()
    panel.removeAttribute('data-sheet')
    if (!keepOpen && panel.isConnected && panel.hasAttribute('popover')) panel.hidePopover?.()
  }
}

/**
 * Follows the pointer from the trigger to its preview. An invisible bridge would block the game's
 * controls. `inside` is the last movement on the trigger. With `exit` it gives the direction,
 * because the browser reports no movement for the event of leaving.
 */
function crossing(
  trigger: HTMLElement,
  inside: PointerEvent | undefined,
  exit: PointerEvent,
  advance: () => void,
) {
  const preview = previews.get(trigger)
  if (!preview || preview.panel.getAttribute('role') !== 'tooltip') return
  const { panel, signal } = preview
  const { top, bottom, left, right } = panel.getBoundingClientRect()
  function distance({ clientX: x, clientY: y }: PointerEvent) {
    return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
  }
  let closest = distance(exit)
  if (!closest) return
  if (inside && distance(inside) > closest) advance()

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

/** Scrolling moves cards under a still pointer, which fires pointer events without movement. */
const resting = ({ movementX, movementY }: PointerEvent) => movementX === 0 && movementY === 0

// The next preview opens sooner while the pointer goes from card to card,
// unless it is on its way into the open one.
let lastLeft = -Infinity
let lastApproach = -Infinity
const browsing = () => performance.now() - lastLeft < 260

/** Opens a preview on hover or keyboard focus and leaves time to cross the gap to it. */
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
  let inside: PointerEvent | undefined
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
    function close() {
      cancel()
      revealed = false
      hide()
    }
    timer = window.setTimeout(close, 200)
    if (!event) return
    stopCrossing = crossing(trigger, inside, event, () => {
      lastApproach = performance.now()
      // Every step towards the preview starts the time anew, so a slow hand gets there too.
      window.clearTimeout(timer)
      timer = window.setTimeout(close, 300)
    })
  }

  /** Waits for a movement of the pointer, because scrolling can also bring a card under it. */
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
    inside = undefined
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
  trigger.addEventListener('pointermove', (event) => (inside = event), { signal, passive: true })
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
