import type { Theme } from '../settings/model'
import coverCss from '../styles/cover.css?inline'
import { Changes } from './dom'
import { keepShape, plainShape, recallShape, type Shape } from './shape'
import { carryPictures, closePanels, openStage, type Stage } from './stage'

export interface PageCover {
  /** Shows the empty frame of the theme, with the skeleton of the page if there is one. */
  paint: (theme: Theme, shape: Shape | null) => void
  lift: () => void
}

/** How long the player waits for an answer before the skeleton of the next page appears. */
const patience = 180
/** The clocks of the two pages differ a little. */
const margin = 60
/** After this time a page that still shows the previous one gives way to its own skeleton. */
const longestHold = 700
/** A little longer than the skeleton fades in page-change.css. */
const farewell = 170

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
  const scene = new Changes()
  const { signal } = cover.abort
  const style = cover.own(document.createElement('style'))
  style.textContent = coverCss
  root.append(style)
  cover.mark(root, 'cover')
  /** The player sees this page and no longer a picture of the previous one. */
  let clear = false
  /** The previous page fades into this one. Unknown before the first frame. */
  let fading: boolean | undefined
  let stage: Stage | undefined
  let known: Shape | null = null
  // The skeleton in the picture of the previous page is there only after a longer wait.
  const isPrepared = () => !!known && answeredAfter() > patience + margin
  // The stylesheet holds the crossfade at its start, with the previous page in full view.
  window.addEventListener(
    'pagereveal',
    ({ viewTransition }) => {
      fading = !!viewTransition
      if (!viewTransition) {
        clear = true
        // The screen was ready before the first frame, so there is nothing to change from.
        if (signal.aborted) scene.close()
        return
      }
      // A busy browser drops the crossfade and shows the page at once. That is no error.
      viewTransition.ready.catch(() => undefined)
      viewTransition.finished.catch(() => undefined)
      if (signal.aborted) return
      // Counted from the press. A skeleton that is already in view is the better one, because it
      // has the pictures on their way.
      const hold = isPrepared() ? longestHold : patience - performance.now() + farewell
      const timer = setTimeout(() => {
        clear = true
        cover.mark(root, 'cover', 'slow')
      }, hold)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          if (clear) viewTransition.skipTransition()
        },
        { once: true },
      )
    },
    { once: true },
  )
  return {
    paint(theme, shape) {
      // Later the screen itself marks the page, and its marks must stay the only ones.
      if (signal.aborted) return
      cover.mark(root, 'ui')
      cover.mark(root, 'theme', theme)
      known = shape
      if (!shape) return
      stage = openStage(scene)
      stage.show(shape)
    },
    lift() {
      if (signal.aborted) return
      cover.close()
      const turns = fading !== false && !clear && !isPrepared() && isOtherScreen(!!known)
      if (!clear && !turns) {
        scene.close()
        return
      }
      if (turns) {
        // Two screens in one picture can't be read. So the previous one gives way to the empty
        // ground, and this one appears on it.
        stage ??= openStage(scene)
        // A skeleton that has just appeared on the previous page goes on here.
        if (!known || answeredAfter() <= patience)
          stage.show({ ...(known ?? unknown()), marks: [] })
        scene.mark(root, 'turn')
      }
      if (stage) scene.mark(stage.host, 'done')
      // The screen is built first, and only then the skeleton begins to fade.
      requestAnimationFrame(() => setTimeout(() => scene.close(), farewell))
    },
  }
}

/** Where the content begins on a page without a shape */
const unknown = () => ({
  left: window.matchMedia('(width >= 980px)').matches ? 88 : 0,
  top: 50,
  native: false,
})

/** Time from the press to the first byte of the answer, when the previous page left the view. */
function answeredAfter(): number {
  const [entry] = performance.getEntriesByType('navigation')
  return entry instanceof PerformanceNavigationTiming ? entry.responseStart : 0
}

/** The same screen can be crossfaded, because most of it lies in the same place. */
function isOtherScreen(inMenus: boolean): boolean {
  const from = 'navigation' in window && window.navigation.activation?.from?.url
  if (!from) return false
  const { pathname, search } = new URL(from)
  if (pathname !== location.pathname) return true
  return inMenus && search !== location.search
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

/** What the page has to know and to do when the player leaves it for a page of the game's menus. */
export interface Departure {
  /** The page of the menus with this address. Undefined for every other link. */
  find: (address: string) => { readonly place: number; readonly from: number } | undefined
  /** Lights the station of the next page, or the one of this page again. */
  head: (address: string) => void
  readonly bar: Element | null
  readonly column: Element | null
}

/**
 * Answers a press at once while the server prepares the next page. It only watches navigations
 * that the game or the player started and never starts, delays or changes one.
 */
export function watchLeaving(departure: () => Departure | null): () => void {
  const watching = new AbortController()
  const { signal } = watching
  let leaving = new Changes()
  let timer: ReturnType<typeof setTimeout> | undefined
  let pressed: { control: Element; time: number } | undefined

  function stay() {
    clearTimeout(timer)
    leaving.close()
    departure()?.head('')
  }

  /**
   * Only for pages of the menus. Any other link may be an action, and its answer may be a question
   * or a refusal. The page stays as it is until then.
   */
  async function depart(address: URL) {
    const page = departure()
    const way = page?.find(address.href)
    if (!page || !way) return
    const trip = leaving
    page.head(address.href)
    const stage = openStage(trip, page.bar, page.column)
    const [known] = await Promise.all([
      recallShape(address).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, patience)),
    ])
    if (trip.abort.signal.aborted) return
    const { left = 0 } = page.column?.getBoundingClientRect() ?? {}
    const shape = known ?? plainShape(Math.max(0, Math.round(left)), 50)
    stage.show(shape, Math.sign(way.place - way.from) * 10)
    closePanels()
    // The next page keeps the last picture of this one for a moment. In it the skeleton is complete.
    window.addEventListener('pageswap', () => stage.finish(), { signal: trip.abort.signal })
    carryPictures(stage, shape, trip)
    // The next page starts with the same picture.
    if (!known) await keepShape(address, shape).catch(() => undefined)
  }

  function leave(event: NavigateEvent) {
    const { destination, downloadRequest, formData, hashChange, navigationType } = event
    if (destination.sameDocument || hashChange || downloadRequest !== null) return
    if (!/^https?:/.test(destination.url)) return
    stay()
    leaving = new Changes()
    leaving.mark(document.documentElement, 'leaving')
    if (pressed?.control.isConnected && event.timeStamp - pressed.time < 1000)
      leaving.mark(pressed.control, 'going')
    event.signal.addEventListener('abort', stay, { once: true, signal })
    timer = setTimeout(stay, longestWait)
    if (!formData && navigationType !== 'reload') depart(new URL(destination.url)).catch(stay)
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
