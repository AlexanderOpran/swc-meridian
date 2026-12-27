import { storage } from 'wxt/utils/storage'
import {
  isNoteDraft,
  LogError,
  type LogDocument,
  type LogRepository,
  type Note,
  type NoteVersion,
} from './model'

// Keep this module in the extension-origin editor. Each tab shares one Web Lock.
const logKey = 'local:captainsLog'
const maxDateMs = 8_640_000_000_000_000 // Largest timestamp a JavaScript Date can display.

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
    // Upgrade v1 notes in memory. Persist only with the next locked edit.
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
      // Failing the whole read prevents the next edit from erasing malformed entries.
      throw new LogError('damaged')
    }
    seen.add(id)
    return { id, title: draft.title, body: draft.body, label: draft.label, updatedAt, revision }
  })
}

// WXT defineItem starts an eager read. Use explicit typed reads so errors reach the editor.
async function read(): Promise<Note[]> {
  return decode(await storage.getItem<LogDocument>(logKey))
}

async function withStorage<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    // Driver errors can contain private text. Only expose the category to the UI.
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
      // Capture the values before waiting for a lock. A Vue draft can change in flight.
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
