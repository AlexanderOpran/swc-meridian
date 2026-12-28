export interface Note {
  id: string
  title: string
  body: string
  label: string
  updatedAt: number
  revision: number
}

export type NoteDraft = Pick<Note, 'title' | 'body' | 'label'>
export type NoteVersion = Pick<Note, 'id' | 'revision'>

export interface LogRepository {
  list(): Promise<Note[]>
  save(draft: NoteDraft, previous?: NoteVersion): Promise<Note>
  remove(previous: NoteVersion): Promise<void>
  /** Reports a change of the saved notes. The caller has to keep an unsaved draft. */
  watch(onChange: () => void): () => void
}

export interface LogDocument {
  version: 2
  notes: readonly Note[]
}

export const limits = { title: 160, label: 80, body: 50_000 } as const

const messages = {
  conflict: 'This note changed in another tab. Reload it or save your draft as a new note.',
  invalid: 'Enter a title or note and stay within the character limits.',
  damaged: 'Could not read the saved notes. The original data is untouched.',
  unavailable:
    'This browser cannot safely coordinate edits between tabs. Your notes are read-only.',
  storage: 'Could not access extension storage. Check available space and try again.',
}

export class LogError extends Error {
  readonly code: keyof typeof messages

  constructor(code: keyof typeof messages) {
    super(messages[code])
    this.name = 'LogError'
    this.code = code
  }
}

export function isNoteDraft(value: unknown): value is NoteDraft {
  return (
    typeof value === 'object' &&
    value !== null &&
    'title' in value &&
    typeof value.title === 'string' &&
    value.title.length <= limits.title &&
    'body' in value &&
    typeof value.body === 'string' &&
    value.body.length <= limits.body &&
    'label' in value &&
    typeof value.label === 'string' &&
    value.label.length <= limits.label &&
    (value.title.trim() !== '' || value.body.trim() !== '')
  )
}

export function filterNotes(notes: readonly Note[], query: string): Note[] {
  const search = query.trim().normalize().toLowerCase()
  if (!search) return [...notes]
  return notes.filter(({ title, label, body }) =>
    [title, label, body].some((text) => text.normalize().toLowerCase().includes(search)),
  )
}

export function exportNotes(notes: readonly Note[]): string {
  // Listed one by one, so nothing that a caller adds to a note can reach the file.
  const entries = notes.map(({ id, title, body, label, updatedAt, revision }) => ({
    id,
    title,
    body,
    label,
    updatedAt,
    revision,
  }))
  const document: LogDocument = { version: 2, notes: entries }
  return JSON.stringify(document, null, 2)
}
