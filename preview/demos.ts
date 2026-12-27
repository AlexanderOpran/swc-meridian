import { LogError, type LogRepository, type Note } from '../src/features/log/model'
import { defaults, type PreferencesStore, type Theme } from '../src/settings/model'

const fictionalNotes: Note[] = [
  {
    id: 'testing-1',
    title: 'Outer passage survey',
    label: 'Aster Vale',
    body: 'Meet the survey crew above Terephon at 8, 14.\n\nCheck the cargo manifest before leaving the station. The spare couplers are still in bay three.',
    updatedAt: 1767700800000,
    revision: 1,
  },
  {
    id: 'testing-2',
    title: 'Repair at Vandor',
    label: 'A Weight of Stars',
    body: 'Inspect the port clamp before the next tow.',
    updatedAt: 1767600800000,
    revision: 1,
  },
  {
    id: 'testing-3',
    title: 'Freight handoff',
    label: 'Selonia',
    body: 'Confirm the unloading order with the station crew.',
    updatedAt: 1767400800000,
    revision: 1,
  },
]

export function demoSettings(theme: Theme = defaults.theme): PreferencesStore {
  const view = { ...defaults, theme }
  return {
    get: () => Promise.resolve({ ...view }),
    set(key, value) {
      view[key] = value
      return Promise.resolve({ ...view })
    },
    watch: () => () => {},
  }
}

// Deliberately ephemeral. Preview data never crosses into extension storage.
export function demoLog(fail = false): LogRepository {
  let notes = fictionalNotes.slice()
  return {
    list: () => Promise.resolve(notes),
    save(draft, previous) {
      if (fail) return Promise.reject(new LogError('storage'))
      const updated = {
        ...draft,
        id: previous?.id ?? crypto.randomUUID(),
        revision: (previous?.revision ?? 0) + 1,
        updatedAt: Date.now(),
      }
      notes = [updated, ...notes.filter((note) => note.id !== updated.id)]
      return Promise.resolve(updated)
    },
    remove(target) {
      notes = notes.filter((note) => note.id !== target.id)
      return Promise.resolve()
    },
    watch: () => () => {},
  }
}
