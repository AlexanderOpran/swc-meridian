import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import {
  inactive,
  type Preference,
  type Preferences,
  type PreferencesStore,
  type Theme,
} from './model'

export function usePreferences(store: PreferencesStore) {
  const view = shallowRef<Preferences>(inactive)
  const pending = ref(true)
  const issue = ref('')
  let revision = 0
  let unsubscribe: (() => void) | undefined
  let stopped = false
  let writing = false
  let refreshAfterWrite = false

  async function load() {
    const current = ++revision
    try {
      const next = await store.get()
      if (current === revision) {
        view.value = next
        issue.value = ''
      }
    } catch {
      if (current === revision) issue.value = 'Can’t read settings. Try again.'
    } finally {
      if (current === revision) pending.value = false
    }
  }

  function start() {
    if (stopped) return
    try {
      unsubscribe ??= store.watch(() => {
        if (stopped) return
        // Chromium may deliver our own storage event before set() resolves.
        // Keep the chosen radio checked until the authoritative refresh lands.
        if (writing) {
          refreshAfterWrite = true
          return
        }
        load().catch(() => {
          issue.value = 'Can’t refresh settings.'
        })
      })
      load().catch(() => {
        issue.value = 'Can’t load settings.'
      })
    } catch {
      issue.value = 'Can’t connect to local storage. Try again.'
      pending.value = false
    }
  }

  async function save<K extends Preference>(key: K, value: Preferences[K]) {
    if (pending.value || stopped) return
    pending.value = true
    writing = true
    let failed = false
    const current = ++revision
    try {
      const next = await store.set(key, value)
      if (current === revision) {
        view.value = next
        issue.value = ''
      }
    } catch {
      failed = true
    } finally {
      writing = false
      if (refreshAfterWrite && !stopped) {
        refreshAfterWrite = false
        await load()
      } else if (current === revision) pending.value = false
      if (failed && !stopped) issue.value = 'Change wasn’t saved. Try again.'
    }
  }

  function toggle(key: Exclude<Preference, 'theme'>) {
    return save(key, !view.value[key])
  }

  function setTheme(theme: Theme) {
    return save('theme', theme)
  }

  onMounted(start)
  onUnmounted(() => {
    stopped = true
    revision++
    unsubscribe?.()
  })

  return { view, pending, issue, toggle, setTheme, retry: start }
}
