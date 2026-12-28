import { storage } from 'wxt/utils/storage'
import { readPreferences, type Preferences, type PreferencesStore } from './model'

const key = 'local:preferences'

// Keep storage reads explicit and fallible. Never let a failed read reset a saved preference.
export const preferences: PreferencesStore = {
  async get() {
    return readPreferences(await storage.getItem<Preferences>(key))
  },
  async set(field, value) {
    return navigator.locks.request(key, async () => {
      const updated = { ...(await preferences.get()), [field]: value }
      await storage.setItem<Preferences>(key, updated)
      return updated
    })
  },
  // The page that changes its layout already shows it. Other tabs keep what they show.
  watch(listener) {
    return storage.watch<Preferences>(key, (next, previous) => {
      const [now, before] = [readPreferences(next), readPreferences(previous)]
      if (JSON.stringify({ ...now, layout: '' }) !== JSON.stringify({ ...before, layout: '' }))
        listener()
    })
  },
}
