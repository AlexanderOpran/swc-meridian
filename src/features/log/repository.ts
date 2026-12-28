import { storage } from 'wxt/utils/storage'
import {
  isNoteDraft,
  LogError,
  type LogDocument,
  type LogRepository,
  type Note,
  type NoteVersion,
} from './model'

// Only for pages of the extension. Web Locks are per origin, so a game page would not share them.
// The name from an earlier version. Another one would hide the notes that are already saved.
const logKey = 'local:captainsLog'
const maxDateMs = 8_640_000_000_000_000 // The latest time that a Date can hold.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function decode(value: unknown): Note[] {
  if (value === null) return []
  if (
    !isRecord(value) ||
    !Array.isArray(value.notes) ||
    (value.version !== 1 && value.version !== 2)
  ) {
    throw new LogError('damaged')
  }

  const entries: unknown[] = value.notes
  const seen = new Set<string>()
  return entries.map((entry) => {
    if (!isRecord(entry)) throw new LogError('damaged')
    const { id, title, body, updatedAt } = entry
    // Notes of version 1 are completed in memory and stored in the new form with the next change.
    const label = value.version === 1 && entry.label === undefined ? '' : entry.label
    const revision = value.version === 1 && entry.revision === undefined ? 1 : entry.revision
    const draft = { title, body, label }
    if (
      !isNoteDraft(draft) ||
      typeof id !== 'string' ||
      id.trim() === '' ||
      seen.has(id) ||
      typeof updatedAt !== 'number' ||
      !Number.isSafeInteger(updatedAt) ||
      updatedAt < 0 ||
      updatedAt > maxDateMs ||
      typeof revision !== 'number' ||
      !Number.isSafeInteger(revision) ||
      revision < 1
    ) {
      // Skipping this entry would erase it with the next change, so the whole read fails.
      throw new LogError('damaged')
    }
    seen.add(id)
    return { id, title: draft.title, body: draft.body, label: draft.label, updatedAt, revision }
  })
}

// WXT's `defineItem` reads at once, before anything could show its error.
async function read(): Promise<Note[]> {
  return decode(await storage.getItem<LogDocument>(logKey))
}

async function withStorage<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    // The browser's own error can contain text of a note, so only its kind is passed on.
    throw error instanceof LogError ? error : new LogError('storage')
  }
}

function edit<T>(change: (notes: Note[]) => T): Promise<T> {
  return withStorage(async () => {
    if (!('locks' in navigator)) throw new LogError('unavailable')
    return navigator.locks.request(logKey, async () => {
      const notes = await read()
      const result = change(notes)
      await storage.setItem<LogDocument>(logKey, { version: 2, notes })
      return result
    })
  })
}

function removeCurrent(notes: Note[], { id, revision }: NoteVersion): void {
  const index = notes.findIndex((note) => note.id === id && note.revision === revision)
  if (index < 0) throw new LogError('conflict')
  notes.splice(index, 1)
}

export function createLogRepository(): LogRepository {
  return {
    list() {
      return withStorage(async () => (await read()).sort((a, b) => b.updatedAt - a.updatedAt))
    },
    async save(draft, previous) {
      if (!isNoteDraft(draft)) throw new LogError('invalid')
      // The draft can change while this waits for the lock, so take its values now.
      const { title, body, label } = draft
      const base = previous && { id: previous.id, revision: previous.revision }
      return edit((notes) => {
        if (base) removeCurrent(notes, base)
        const note = {
          title,
          body,
          label,
          id: base?.id ?? crypto.randomUUID(),
          revision: (base?.revision ?? 0) + 1,
          updatedAt: Date.now(),
        }
        if (!Number.isSafeInteger(note.revision) || notes.some(({ id }) => id === note.id)) {
          throw new LogError('conflict')
        }
        notes.unshift(note)
        return note
      })
    },
    remove({ id, revision }) {
      return edit((notes) => removeCurrent(notes, { id, revision }))
    },
    watch(onChange) {
      try {
        return storage.watch<LogDocument>(logKey, () => onChange())
      } catch {
        throw new LogError('storage')
      }
    },
  }
}
