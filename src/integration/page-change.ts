import type { Theme } from '../settings/model'
import coverCss from '../styles/cover.css?inline'
import { Changes } from './dom'

export interface PageCover {
  /** Shows the empty frame of the theme if the page takes long to arrive. */
  paint: (theme: Theme) => void
  lift: () => void
}

/** After this time the player sees that the page is still arriving, not the previous one. */
const longestHold = 700

/**
 * Hides the game's own page from its first byte until Meridian has drawn its screen, so that one
 * page changes into the next in a single step. If this script fails, the stylesheet uncovers the
 * page by itself.
 */
export function coverPage(): PageCover {
  // A page that is already on the screen must not disappear again.
  if (document.readyState !== 'loading') return { paint: () => undefined, lift: () => undefined }
  const root = document.documentElement
  const cover = new Changes()
  const { signal } = cover.abort
  const style = cover.own(document.createElement('style'))
  style.textContent = coverCss
  root.append(style)
  cover.mark(root, 'cover')
  // The stylesheet holds the crossfade at its start, with the previous page in full view.
  window.addEventListener(
    'pagereveal',
    ({ viewTransition }) => {
      if (!viewTransition) return
      // A busy browser drops the crossfade and shows the page at once. That is no error.
      viewTransition.ready.catch(() => undefined)
      viewTransition.finished.catch(() => undefined)
      let slow = false
      const timer = setTimeout(() => {
        slow = true
        cover.mark(root, 'cover', 'slow')
      }, longestHold)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          if (slow) viewTransition.skipTransition()
        },
        { once: true },
      )
    },
    { signal },
  )
  return {
    paint(theme) {
      // Later the screen itself marks the page, and its marks must stay the only ones.
      if (signal.aborted) return
      cover.mark(root, 'ui')
      cover.mark(root, 'theme', theme)
    },
    lift: () => cover.close(),
  }
}

/** Resolves when the game has built its page and has run its own start-up code. */
export function pageBuilt(): Promise<void> {
  return new Promise((resolve) => {
    if (document.readyState !== 'loading') resolve()
    // The game's jQuery defers its start-up code with timers. This timer is queued behind them.
    else window.addEventListener('DOMContentLoaded', () => setTimeout(resolve), { once: true })
  })
}

/** A download leaves the player on this page, and the browser reports no end of the navigation. */
const longestWait = 8_000

/**
 * Answers a press at once while the server prepares the next page. It only watches navigations
 * that the game or the player started and never starts, delays or changes one.
 */
export function watchLeaving(): () => void {
  const watching = new AbortController()
  const { signal } = watching
  let leaving = new Changes()
  let timer: ReturnType<typeof setTimeout> | undefined
  let pressed: { control: Element; time: number } | undefined

  function stay() {
    clearTimeout(timer)
    leaving.close()
  }

  function leave(event: NavigateEvent) {
    const { destination, downloadRequest, hashChange } = event
    if (destination.sameDocument || hashChange || downloadRequest !== null) return
    if (!/^https?:/.test(destination.url)) return
    stay()
    leaving = new Changes()
    leaving.mark(document.documentElement, 'leaving')
    if (pressed?.control.isConnected && event.timeStamp - pressed.time < 1000)
      leaving.mark(pressed.control, 'going')
    event.signal.addEventListener('abort', stay, { once: true, signal })
    timer = setTimeout(stay, longestWait)
  }

  window.addEventListener(
    'click',
    (event) => {
      const [target] = event.composedPath()
      const control = target instanceof Element ? target.closest('a, button') : null
      // Meridian passes a press on to the game's own control. The player pressed the first one.
      // Only a station can also be pressed with a number key.
      if (!event.isTrusted && !control?.closest('.stations')) return
      pressed = control ? { control, time: event.timeStamp } : undefined
    },
    { capture: true, signal },
  )
  // The page may come back from the history. It must not still look as if it were leaving.
  window.addEventListener('pagehide', stay, { signal })
  if ('navigation' in window) window.navigation.addEventListener('navigate', leave, { signal })
  return () => {
    watching.abort()
    stay()
  }
}
