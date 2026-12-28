import { storage } from 'wxt/utils/storage'
import { defineContentScript } from 'wxt/utils/define-content-script'
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { fixtureBuild } from '../build-mode'
import { acceptsOrigin, getView, keepChoice, openLog, viewKey } from '../settings/messages'
import { inactive, sameInterface, type Preferences } from '../settings/model'
import { connectPage, shadowCss } from '../integration/page'
import { coverPage, pageBuilt } from '../integration/page-change'
import { recallShape } from '../integration/shape'
import { loadTypeface } from '../integration/typeface'

export default defineContentScript({
  matches: ['https://www.swcombine.com/*'],
  // Early enough to cover the game's page before it is painted.
  runAt: 'document_start',
  noScriptStartedPostMessage: true,
  async main(ctx) {
    if (!acceptsOrigin(location.href)) return
    const cover = coverPage()
    ctx.onInvalidated(() => cover.lift())
    // Reviewers must be able to tell "no matching adapter" from "extension not loaded".
    if (__MERIDIAN_BUILD__) {
      const root = document.documentElement
      ctx.onInvalidated(() => {
        if (root.dataset.meridianBuild === __MERIDIAN_BUILD__) delete root.dataset.meridianBuild
      })
    }
    const built = pageBuilt()
    let preferences: Preferences = inactive
    let revision = 0
    // Set until the page has the interface it needs, also when a newer call takes over the work.
    let stale = true

    const ui = await createShadowRootUi(ctx, {
      name: 'meridian-deck',
      position: 'inline',
      css: shadowCss,
      inheritStyles: true,
      onMount(container, _shadow, host) {
        return connectPage(
          { container, host },
          preferences,
          openLog,
          fixtureBuild ? 'fixtures' : 'verified',
          (choice) => {
            // The page keeps its new layout even if it can't be stored.
            keepChoice(choice).catch(() => undefined)
          },
        )
      },
      onRemove: (dispose) => dispose?.(),
    })

    async function refresh() {
      const token = ++revision
      const [next, shape] = await Promise.all([
        getView().catch(() => inactive),
        recallShape(new URL(location.href)).catch(() => null),
      ])
      if (ctx.isInvalid || token !== revision) return
      if (!stale && sameInterface(next, preferences)) return
      const active = next.enabled && (next.redesign || next.tools)
      if (active && next.redesign) cover.paint(next.theme, shape)
      else cover.lift()
      // Both take their time while the page is still arriving. Without the typeface the page
      // works in one of the system.
      await Promise.all([active && loadTypeface().catch(() => undefined), built])
      if (ctx.isInvalid || token !== revision) return
      ui.remove()
      preferences = next
      stale = false
      cover.lift()
      if (active) ui.mount()
      if (__MERIDIAN_BUILD__) {
        const root = document.documentElement
        root.dataset.meridianBuild = __MERIDIAN_BUILD__
        root.dispatchEvent(new Event('meridian:mounted'))
      }
    }

    function sync() {
      refresh().catch(() => {
        stale = true
        ui.remove()
        cover.lift()
      })
    }
    // Both events can fire for a single in-page Actions link. Replacing the
    // layout then would discard the query and undo the browser's anchor scroll.
    let route = location.pathname + location.search
    function navigate() {
      const next = location.pathname + location.search
      if (next === route) return
      route = next
      stale = true
      sync()
    }
    ctx.addEventListener(window, 'popstate', navigate)
    ctx.addEventListener(window, 'hashchange', navigate)
    // A page from the history is still complete. Only changed settings give it a new interface.
    ctx.addEventListener(window, 'pageshow', (event) => {
      if (event.persisted) sync()
    })
    ctx.onInvalidated(() => {
      revision++
      ui.remove()
    })
    try {
      const unwatch = storage.watch<Preferences>(viewKey, () => sync())
      ctx.onInvalidated(() => {
        try {
          unwatch()
        } catch {
          // The extension was updated or reloaded, and the browser has already ended the watch.
        }
      })
    } catch {
      // Without change events the page still gets the settings it was opened with.
    }
    sync()
  },
})
