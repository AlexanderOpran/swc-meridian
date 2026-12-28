import { storage } from 'wxt/utils/storage'
import { defineContentScript } from 'wxt/utils/define-content-script'
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { fixtureBuild } from '../build-mode'
import { acceptsOrigin, getView, keepLayout, openLog, signalKey } from '../settings/messages'
import { inactive, type Preferences } from '../settings/model'
import { connectPage, shadowCss } from '../integration/page'
import { loadTypeface } from '../integration/typeface'

export default defineContentScript({
  matches: ['https://www.swcombine.com/*'],
  runAt: 'document_idle',
  noScriptStartedPostMessage: true,
  async main(ctx) {
    if (!acceptsOrigin(location.href)) return
    // Reviewers must be able to tell "no matching adapter" from "extension not loaded".
    if (__MERIDIAN_BUILD__) {
      const root = document.documentElement
      ctx.onInvalidated(() => {
        if (root.dataset.meridianBuild === __MERIDIAN_BUILD__) delete root.dataset.meridianBuild
      })
    }
    let preferences: Preferences = inactive
    let revision = 0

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
          (layout) => {
            // The page keeps the new layout even if it can't be stored.
            keepLayout(layout).catch(() => undefined)
          },
        )
      },
      onRemove: (dispose) => dispose?.(),
    })

    const refresh = async () => {
      const token = ++revision
      const next = await getView().catch(() => inactive)
      // Without it the page still works, in a typeface of the system.
      if (next.enabled) await loadTypeface().catch(() => undefined)
      if (ctx.isInvalid || token !== revision) return
      ui.remove()
      preferences = next
      if (next.enabled && (next.redesign || next.tools)) ui.mount()
      if (__MERIDIAN_BUILD__) {
        const root = document.documentElement
        root.dataset.meridianBuild = __MERIDIAN_BUILD__
        root.dispatchEvent(new Event('meridian:mounted'))
      }
    }

    const sync = () => {
      refresh().catch(() => ui.remove())
    }
    let unsubscribe: (() => void) | undefined
    function activate() {
      if (ctx.isInvalid || unsubscribe) return
      try {
        unsubscribe = storage.watch<string>(signalKey, sync)
        sync()
      } catch {
        ui.remove()
      }
    }
    function deactivate() {
      revision++
      unsubscribe?.()
      unsubscribe = undefined
      ui.remove()
    }
    // Both events can fire for a single in-page Actions link. Replacing the
    // layout then would discard the query and undo the browser's anchor scroll.
    let route = location.pathname + location.search
    function navigate() {
      const next = location.pathname + location.search
      if (next === route) return
      route = next
      sync()
    }
    ctx.addEventListener(window, 'pagehide', deactivate)
    ctx.addEventListener(window, 'pageshow', activate)
    ctx.addEventListener(window, 'popstate', navigate)
    ctx.addEventListener(window, 'hashchange', navigate)
    ctx.onInvalidated(deactivate)
    activate()
  },
})
