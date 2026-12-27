import { computed, onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'
import {
  filterNotes,
  isNoteDraft,
  LogError,
  type LogRepository,
  type Note,
  type NoteDraft,
  type NoteVersion,
} from './model'

function draftOf(note: Note | null): NoteDraft {
  return { title: note?.title ?? '', label: note?.label ?? '', body: note?.body ?? '' }
}

export function useLog(
  repository: LogRepository,
  enabled: Ref<boolean>,
  savedMessage = 'Saved on this device',
) {
  const notes = shallowRef<readonly Note[]>([])
  const original = shallowRef<Note | null>(null)
  const draft = ref(draftOf(null))
  const query = ref('')
  const issue = ref('')
  const readIssue = ref('')
  const status = ref('')
  const writing = ref<'save' | 'delete' | null>(null)
  const pending = computed(() => writing.value !== null)
  const loading = ref(true)
  let first = true
  let generation = 0
  let stopWatching: (() => void) | undefined
  const filtered = computed(() => filterNotes(notes.value, query.value))
  const dirty = computed(() => {
    const saved = draftOf(original.value)
    return (
      draft.value.title !== saved.title ||
      draft.value.label !== saved.label ||
      draft.value.body !== saved.body
    )
  })
  const revisionChanged = computed(() => {
    const saved = original.value
    return (
      saved !== null &&
      notes.value.find((item) => item.id === saved.id)?.revision !== saved.revision
    )
  })
  const stale = computed(() => !pending.value && revisionChanged.value)
  const canSave = computed(
    () =>
      !loading.value &&
      !readIssue.value &&
      !pending.value &&
      dirty.value &&
      isNoteDraft(draft.value),
  )
  const progress = computed(() => {
    if (writing.value === 'delete') return 'Deleting…'
    if (writing.value === 'save') return 'Saving…'
    if (!dirty.value) return ''
    if (!draft.value.title.trim() && !draft.value.body.trim()) return 'Add a title or note to save.'
    return 'Unsaved changes'
  })

  function edit(note: Note | null) {
    original.value = note
    draft.value = draftOf(note)
    status.value = ''
    issue.value = ''
  }

  function reload() {
    edit(notes.value.find((item) => item.id === original.value?.id) ?? null)
  }

  function failure(error: unknown) {
    return error instanceof LogError ? error.message : 'Local storage is unavailable. Try again.'
  }

  async function refresh() {
    if (!enabled.value || !stopWatching) return
    const current = ++generation
    try {
      const updated = await repository.list()
      if (current !== generation) return
      notes.value = updated
      readIssue.value = ''
      if (first) {
        first = false
        edit(updated[0] ?? null)
      } else if (!dirty.value && !pending.value && original.value) {
        const match = updated.find((item) => item.id === original.value?.id)
        if (!match || match.revision !== original.value.revision) edit(match ?? null)
      }
    } catch (error) {
      if (generation === current) readIssue.value = failure(error)
    } finally {
      if (generation === current) loading.value = false
    }
  }

  function start() {
    try {
      stopWatching ??= repository.watch(() => {
        refresh().catch((error) => {
          readIssue.value = failure(error)
        })
      })
      refresh().catch((error) => {
        readIssue.value = failure(error)
      })
    } catch (error) {
      readIssue.value = failure(error)
      loading.value = false
    }
  }

  function stop() {
    generation++
    stopWatching?.()
    stopWatching = undefined
  }

  watch(
    enabled,
    (allowed) => {
      if (allowed) start()
      else stop()
    },
    { immediate: true },
  )
  onUnmounted(stop)

  async function reportWriteError(error: unknown) {
    const conflict = error instanceof LogError && error.code === 'conflict'
    if (conflict) await refresh()
    // The conflict actions already explain stale revisions. Keep unrelated errors visible.
    issue.value = conflict && revisionChanged.value ? '' : failure(error)
  }

  async function save(asNew = false): Promise<boolean> {
    if (!canSave.value || !enabled.value || (stale.value && !asNew)) return false
    writing.value = 'save'
    issue.value = ''
    try {
      const saved = await repository.save(
        { ...draft.value },
        asNew ? undefined : (original.value ?? undefined),
      )
      generation++
      notes.value = [saved, ...notes.value.filter((item) => item.id !== saved.id)]
      edit(saved)
      query.value = ''
      status.value = savedMessage
      await refresh()
      return true
    } catch (error) {
      await reportWriteError(error)
      return false
    } finally {
      writing.value = null
    }
  }

  async function remove(target: NoteVersion): Promise<boolean> {
    if (!enabled.value || readIssue.value || pending.value || stale.value) return false
    // Another tab can replace the selected revision while confirmation is open.
    if (target.id !== original.value?.id || target.revision !== original.value.revision) {
      issue.value = 'The note changed in another tab. Review the latest version before deleting.'
      return false
    }
    writing.value = 'delete'
    issue.value = ''
    try {
      await repository.remove(target)
      generation++
      notes.value = notes.value.filter((item) => item.id !== target.id)
      edit(filtered.value[0] ?? null)
      status.value = 'Note deleted'
      await refresh()
      return true
    } catch (error) {
      await reportWriteError(error)
      return false
    } finally {
      writing.value = null
    }
  }

  return {
    notes,
    filtered,
    original,
    draft,
    query,
    dirty,
    stale,
    pending,
    loading,
    readIssue,
    issue,
    canSave,
    progress,
    status,
    edit,
    reload,
    save,
    remove,
    retry: start,
  }
}
