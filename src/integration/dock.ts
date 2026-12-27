import { shallowRef } from 'vue'
import type { GameFrame } from '../adapters/game-shell'
import { Changes } from './dom'

export type DockMode = 'spine' | 'strip' | 'compact'

/** Only our two hosts move into the game. The original task menu stays in its form and tree. */
export function arrangeDock(
  frame: GameFrame,
  bridge: HTMLElement,
  changes: Changes,
  spine?: HTMLElement,
) {
  const { grid, rail, header } = frame
  const { signal } = changes.abort
  const narrow = window.matchMedia?.(spine ? '(width < 980px)' : '(width < 1170px)')
  const mode = shallowRef<DockMode>('strip')
  const near = shallowRef(false)
  let layout = new Changes()
  let raised = new Changes()

  header.insertBefore(bridge, header.querySelector(':scope > .header_alertcontainer'))
  if (spine) grid.prepend(spine)

  function placeMenu(first: boolean) {
    raised.close()
    raised = new Changes()
    near.value = first
    if (first) raised.mark(grid, 'menu-first')
  }

  function arrange() {
    const next = narrow?.matches ? 'compact' : spine ? 'spine' : 'strip'
    if (mode.value === next && grid.dataset.meridianLayout === next) return
    mode.value = next
    layout.close()
    layout = new Changes()
    layout.mark(grid, 'layout', next)
    if (rail.contains(document.activeElement)) placeMenu(true)
  }

  function escapeMenu(event: KeyboardEvent) {
    if (!near.value || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    const opener = event.composedPath()[0]
    if (
      !(event.target instanceof HTMLAnchorElement) &&
      !(opener instanceof HTMLButtonElement && opener.matches('.game-menu'))
    )
      return
    event.preventDefault()
    placeMenu(false)
    const source = mode.value === 'spine' && spine ? spine : bridge
    source.shadowRoot?.querySelector<HTMLButtonElement>('.game-menu')?.focus()
  }

  arrange()
  narrow?.addEventListener('change', arrange, { signal })
  window.addEventListener('resize', arrange, { signal })
  rail.addEventListener('keydown', escapeMenu, { signal })
  header.addEventListener('keydown', escapeMenu, { signal })
  spine?.addEventListener('keydown', escapeMenu, { signal })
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
      placeMenu(!near.value)
    },
  }
}
