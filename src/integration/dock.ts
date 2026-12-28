import { shallowRef } from 'vue'
import type { GameFrame } from '../adapters/game-shell'
import { Changes } from './dom'

export type DockMode = 'spine' | 'compact'

const controls = 'a[href], button, input, select, textarea, [tabindex]'

function reachable(control: HTMLElement) {
  if (control.tabIndex < 0 || control.matches(':disabled')) return false
  if (typeof control.checkVisibility !== 'function') return true
  return control.checkVisibility({ checkVisibilityCSS: true })
}

/** Only our two hosts move into the game. The original task menu stays in its form and tree. */
export function arrangeDock(
  frame: GameFrame,
  bridge: HTMLElement,
  changes: Changes,
  spine: HTMLElement,
) {
  const { grid, rail, header } = frame
  const pages = header.querySelector<HTMLElement>(':scope > .header_topmenu')
  const { signal } = changes.abort
  const narrow = window.matchMedia?.('(width < 980px)')
  const mode = shallowRef<DockMode>('spine')
  const near = shallowRef(false)
  let layout = new Changes()
  let raised = new Changes()

  header.insertBefore(bridge, header.querySelector(':scope > .header_alertcontainer'))
  grid.prepend(spine)

  // One mark opens both native menus as a panel over the page. Their styles do the rest.
  function setMenu(open: boolean) {
    if (near.value === open) return
    raised.close()
    raised = new Changes()
    near.value = open
    if (open) raised.mark(grid, 'menu-open')
  }

  function arrange() {
    const next = narrow?.matches ? 'compact' : 'spine'
    if (mode.value === next && grid.dataset.meridianLayout === next) return
    mode.value = next
    layout.close()
    layout = new Changes()
    layout.mark(grid, 'layout', next)
  }

  function opener() {
    const host = mode.value === 'spine' ? spine : bridge
    return host.shadowRoot?.querySelector<HTMLButtonElement>('.game-menu') ?? null
  }

  // Once the player presses or focuses anything else, the panel would only be in the way of it.
  function leaveMenu(event: Event) {
    if (!near.value) return
    const path = event.composedPath()
    if ([rail, pages, opener()].some((part) => part && path.includes(part))) return
    setMenu(false)
  }

  function closeMenu(event: KeyboardEvent) {
    // A game field inside the menu keeps its own Escape.
    const [source] = event.composedPath()
    if (source instanceof Element && source.matches('input, select, textarea')) return
    event.preventDefault()
    setMenu(false)
    opener()?.focus()
  }

  // The button and the two menus are far apart in the page. Tab follows what the player sees.
  function walkMenu(event: KeyboardEvent) {
    const button = opener()
    const [source] = event.composedPath()
    const stops = [rail, pages]
      .flatMap((part) => Array.from(part?.querySelectorAll<HTMLElement>(controls) ?? []))
      .filter(reachable)
    const from = stops.findIndex((stop) => stop === source)
    if (!button || (from === -1 && source !== button)) return
    const next = from + (event.shiftKey ? -1 : 1)
    const target = next === -1 ? button : stops[next]
    if (target) {
      event.preventDefault()
      target.focus()
      return
    }
    // Past either end the browser itself goes on from the button.
    setMenu(false)
    button.focus()
  }

  function steerMenu(event: KeyboardEvent) {
    if (!near.value || event.defaultPrevented || event.isComposing) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape') closeMenu(event)
    else if (event.key === 'Tab') walkMenu(event)
  }

  arrange()
  narrow?.addEventListener('change', arrange, { signal })
  window.addEventListener('resize', arrange, { signal })
  // Going back in history must show the page and not a menu left open on it.
  window.addEventListener('pagehide', () => setMenu(false), { signal })
  document.addEventListener('keydown', steerMenu, { signal })
  document.addEventListener('focusin', leaveMenu, { signal })
  document.addEventListener('pointerdown', leaveMenu, { capture: true, signal })
  signal.addEventListener(
    'abort',
    () => {
      raised.close()
      layout.close()
    },
    { once: true },
  )

  return {
    mode,
    near,
    toggleMenu() {
      setMenu(!near.value)
    },
  }
}
