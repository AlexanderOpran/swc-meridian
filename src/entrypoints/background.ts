import { defineBackground } from 'wxt/utils/define-background'
import { browser } from 'wxt/browser'
import { storage } from 'wxt/utils/storage'
import { acceptsOrigin, isRequest, signalKey, type Request } from '../settings/messages'
import { preferences } from '../settings/store'
import { inactive } from '../settings/model'

export default defineBackground(() => {
  // Only trusted extension pages may read local storage. Session storage carries
  // one opaque invalidation signal so a disabled tab can be re-enabled.
  const ready = Promise.all([
    browser.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
    browser.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' }),
  ]).then(
    () => true,
    () => false,
  )

  preferences.watch(() => {
    storage.setItem<string>(signalKey, crypto.randomUUID()).catch(() => {
      console.warn('Meridian could not notify open tabs of the interface change.')
    })
  })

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
