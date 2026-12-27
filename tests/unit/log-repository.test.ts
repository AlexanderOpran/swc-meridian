// @vitest-environment node
// Node 24 supplies real Web Locks. jsdom does not coordinate writes across editors.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { exportNotes, filterNotes, limits, type Note } from '../../src/features/log/model'
import { createLogRepository } from '../../src/features/log/repository'

const draft = { title: 'Port call', label: 'High Tide', body: 'Check the mooring.\n\n  Bay 4' }
const note: Note = { ...draft, id: 'legacy-id', revision: 1, updatedAt: 100 }

beforeEach(() => {
  fakeBrowser.reset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Captain’s Log', () => {
  it('restores, edits and removes notes across editors without syncing their text', async () => {
    const first = createLogRepository()
    const second = createLogRepository()
    expect(await first.list()).toEqual([])
    const saved = await first.save(draft)
    expect(await second.list()).toEqual([saved])
    const edited = await second.save({ ...draft, title: 'New berth' }, saved)
    expect(edited).toMatchObject({ ...draft, title: 'New berth', id: saved.id, revision: 2 })
    expect(await first.list()).toEqual([edited])
    expect(await fakeBrowser.storage.sync.get()).toEqual({})
    await first.remove(edited)
    expect(await second.list()).toEqual([])
  })

  it('preserves independent edits and rejects competing revisions under the same lock', async () => {
    const left = createLogRepository()
    const right = createLogRepository()
    const [a, b] = await Promise.all([left.save(draft), right.save({ ...draft, title: 'Return' })])
    const first = left.save({ ...draft, title: 'Berth 1' }, a)
    const base = { ...a }
    const stale = right.save({ ...draft, title: 'Berth 2' }, base)
    base.revision += 1 // Changing a reactive reference cannot authorize the pending edit.
    const [latest] = await Promise.all([
      first,
      expect(stale).rejects.toMatchObject({ code: 'conflict' }),
    ])
    await expect(right.remove(a)).rejects.toMatchObject({ code: 'conflict' })
    expect(await right.list()).toEqual([latest, b])
    await left.remove(latest)
    await expect(right.save(draft, latest)).rejects.toMatchObject({ code: 'conflict' })
    expect(await left.list()).toEqual([b])
  })

  it('captures the draft before waiting for a write', async () => {
    const editor = createLogRepository()
    const mutable = { ...draft }
    const saving = editor.save(mutable)
    mutable.body = 'Typed after pressing Save'
    expect(await saving).toMatchObject(draft)
    expect(await editor.list()).toMatchObject([draft])
  })

  it('watches only log changes and stops on unsubscribe', async () => {
    const onChange = vi.fn()
    const stop = createLogRepository().watch(onChange)
    await fakeBrowser.storage.local.set({ unrelated: true })
    expect(onChange).not.toHaveBeenCalled()
    const other = createLogRepository()
    const saved = await other.save(draft)
    expect(onChange).toHaveBeenCalledExactlyOnceWith()
    stop()
    await other.remove(saved)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('migrates older notes on the next successful write, preserving IDs and line breaks', async () => {
    const old = { id: note.id, title: note.title, body: note.body, updatedAt: note.updatedAt }
    const legacy = { version: 1, notes: [old] }
    await fakeBrowser.storage.local.set({ captainsLog: legacy })
    const editor = createLogRepository()
    const migrated = { ...note, label: '' }
    expect(await editor.list()).toEqual([migrated])
    expect(await fakeBrowser.storage.local.get('captainsLog')).toEqual({ captainsLog: legacy })
    const created = await editor.save(draft)
    expect(await fakeBrowser.storage.local.get('captainsLog')).toEqual({
      captainsLog: { version: 2, notes: [created, migrated] },
    })
  })

  it.each([
    'malformed',
    { version: 3, notes: [note] },
    { version: 2, notes: null },
    { version: 2, notes: [note, null] },
    { version: 2, notes: [note, note] },
    { version: 2, notes: [{ ...note, revision: 0 }] },
    { version: 2, notes: [{ ...note, updatedAt: Number.MAX_SAFE_INTEGER }] },
    { version: 1, notes: [{ ...note, body: { invalid: true } }] },
  ])('refuses to overwrite malformed or newer data (case %#)', async (captainsLog) => {
    await fakeBrowser.storage.local.set({ captainsLog })
    const editor = createLogRepository()
    await expect(editor.list()).rejects.toMatchObject({ code: 'damaged' })
    await expect(editor.save(draft)).rejects.toMatchObject({ code: 'damaged' })
    await expect(editor.remove(note)).rejects.toMatchObject({ code: 'damaged' })
    expect(await fakeBrowser.storage.local.get('captainsLog')).toEqual({ captainsLog })
  })

  it('rejects empty or oversized entries without changing the saved note', async () => {
    const editor = createLogRepository()
    const saved = await editor.save({ ...draft, title: '' })
    await expect(editor.save({ ...draft, title: ' ', body: '\n' }, saved)).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(
      editor.save({ ...draft, label: 'x'.repeat(limits.label + 1) }),
    ).rejects.toMatchObject({
      code: 'invalid',
    })
    expect(await editor.list()).toEqual([saved])
  })

  it('propagates read failures without treating them as an empty log', async () => {
    const later = { ...note, id: 'later', updatedAt: 200 }
    await fakeBrowser.storage.local.set({ captainsLog: { version: 2, notes: [note, later] } })
    const get = vi.spyOn(fakeBrowser.storage.local, 'get')
    get.mockRejectedValueOnce(new Error(draft.body))
    const editor = createLogRepository()
    const reading = editor.list()
    await expect(reading).rejects.toMatchObject({ code: 'storage' })
    await expect(reading).rejects.not.toThrow(draft.body)
    get.mockRejectedValueOnce(new Error('Read failed'))
    await expect(editor.save(draft)).rejects.toMatchObject({ code: 'storage' })
    expect(await editor.list()).toEqual([later, note])
  })

  it('reports write failures without leaking text and releases the lock for retries', async () => {
    const editor = createLogRepository()
    const saved = await editor.save(draft)
    vi.spyOn(fakeBrowser.storage.local, 'set').mockRejectedValueOnce(new Error(draft.body))
    const writing = editor.save({ ...draft, title: 'Updated berth' }, saved)
    await expect(writing).rejects.toMatchObject({ code: 'storage' })
    await expect(writing).rejects.not.toThrow(draft.body)
    expect(await editor.list()).toEqual([saved])
    await editor.remove(saved)
    expect(await editor.list()).toEqual([])
  })

  it('remains readable but refuses unsafe writes without Web Locks', async () => {
    const editor = createLogRepository()
    const saved = await editor.save(draft)
    const original = navigator
    vi.stubGlobal('navigator', {})
    try {
      await expect(editor.save(draft)).rejects.toMatchObject({ code: 'unavailable' })
      await expect(editor.remove(saved)).rejects.toMatchObject({ code: 'unavailable' })
      expect(await editor.list()).toEqual([saved])
    } finally {
      vi.stubGlobal('navigator', original)
    }
  })

  it('searches title, body and manual labels and exports only persisted fields', () => {
    const entries = [
      { ...note, transient: 'unsaved text' },
      { ...note, id: 'b', label: 'Café' },
    ]
    expect(filterNotes(entries, '  HIGH tide ')).toEqual([entries[0]])
    expect(filterNotes(entries, 'Cafe\u0301')).toEqual([entries[1]])
    expect(filterNotes(entries, 'port')).toEqual(entries)
    expect(filterNotes(entries, 'bay 4')).toEqual(entries)
    expect(filterNotes(entries, 'missing')).toEqual([])
    expect(JSON.parse(exportNotes(entries))).toEqual({ version: 2, notes: [note, entries[1]] })
  })
})
