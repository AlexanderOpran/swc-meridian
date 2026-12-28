import { defineBackground } from 'wxt/utils/define-background'
import { browser } from 'wxt/browser'
import { storage } from 'wxt/utils/storage'
import { acceptsOrigin, isRequest, viewKey, type Request } from '../settings/messages'
import { preferences } from '../settings/store'
import { inactive, type Preferences } from '../settings/model'

export default defineBackground(() => {
  // Only extension pages may read local storage, where the notes are. Content scripts may also
  // read session storage, which holds a copy of the settings and the skeletons of visited pages.
  const ready = Promise.all([
    browser.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
    browser.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' }),
  ]).then(
    () => true,
    () => false,
  )

  /** Open pages see the change and new ones start with it. */
  async function publish() {
    const view = (await ready) ? await preferences.get() : inactive
    await storage.setItem<Preferences>(viewKey, view)
  }
  function announce() {
    publish().catch(async () => {
      console.warn('Meridian could not pass the settings on to open tabs.')
      // Without a copy a page has to ask, and gets no interface if the settings can't be read.
      await storage.removeItem(viewKey).catch(() => undefined)
    })
  }
  announce()
  preferences.watch(announce)

  async function handle(request: Request) {
    if (!(await ready)) return inactive
    const view = await preferences.get()
    switch (request.type) {
      case 'meridian:preferences':
        return view
      case 'meridian:log':
        if (!view.enabled || !view.tools) return false
        await browser.tabs.create({ url: browser.runtime.getURL('/log.html') })
        return true
      case 'meridian:layout-places':
      case 'meridian:layout-list':
        if (!view.enabled || !view.redesign) return false
        await preferences.set('layout', request.type.endsWith('list') ? 'list' : 'places')
        return true
      case 'meridian:figure-man':
      case 'meridian:figure-woman':
        if (!view.enabled || !view.redesign) return false
        await preferences.set('figure', request.type.endsWith('-man') ? 'man' : 'woman')
        return true
    }
  }

  browser.runtime.onMessage.addListener((message: unknown, sender, reply) => {
    if (sender.id !== browser.runtime.id || !acceptsOrigin(sender.url) || !isRequest(message))
      return false
    handle(message)
      .then(reply)
      .catch(() => reply(false))
    return true
  })
})
