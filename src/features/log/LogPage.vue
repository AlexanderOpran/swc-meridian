<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PreferencesStore } from '../../settings/model'
import { useDocumentTheme } from '../../settings/useDocumentTheme'
import { usePreferences } from '../../settings/usePreferences'
import UiIcon from '../../ui/UiIcon.vue'
import StationMark from '../shell/StationMark.vue'
import { exportNotes, limits, type LogRepository, type Note } from './model'
import { useLog } from './useLog'

const props = defineProps<{
  repository: LogRepository
  store: PreferencesStore
  demo?: { disclosure: string; receipt: string }
}>()
const emit = defineEmits<{ close: [] }>()

const settings = usePreferences(props.store)
useDocumentTheme(() => settings.view.value.theme)
const enabled = computed(
  () => !settings.issue.value && settings.view.value.enabled && settings.view.value.tools,
)
const {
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
  retry,
} = useLog(props.repository, enabled, props.demo?.receipt)

/** The note is being read or written, or it can't be read. */
const fixed = computed(() => loading.value || pending.value || !!readIssue.value)

const title = ref<HTMLInputElement>()
const body = ref<HTMLTextAreaElement>()
const index = ref<HTMLElement>()
const receipt = ref<HTMLElement>()
const search = ref<HTMLInputElement>()
const newButton = ref<HTMLButtonElement>()
const resumeButton = ref<HTMLButtonElement>()
const copyButton = ref<HTMLButtonElement>()
const exportIssue = ref('')
const dialog = ref<HTMLDialogElement>()
const cancel = ref<HTMLButtonElement>()
const showEditor = ref(false)
let lastField: HTMLInputElement | HTMLTextAreaElement | undefined
type Intent =
  | { kind: 'close' }
  | { kind: 'edit'; note: Note | null }
  | { kind: 'delete'; note: Note }
const intent = shallowRef<Intent | null>(null)
const deleting = computed(() => intent.value?.kind === 'delete')
const dates = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })

// A note without a title is listed by its first line. The texts are cut because a screen reader
// reads all of them as the name of the row.
const rows = computed(() =>
  filtered.value.map((note) => {
    const text = note.body.trim().slice(0, 280)
    const name = note.title.trim()
    const heading = name || text.split('\n', 1)[0]?.slice(0, 100) || 'Untitled note'
    const excerpt = name ? text : text.slice(heading.length).trimStart()
    return { note, heading, excerpt: excerpt.slice(0, 180) }
  }),
)

// The browser ignores typing beyond the limit without saying why, so the count shows near it.
const room = computed(() => {
  const left = limits.body - draft.value.body.length
  if (left > 1000) return ''
  return left === 1 ? '1 character left' : `${left} characters left`
})

function rememberField(event: Event) {
  const field = event.target
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) lastField = field
}

async function showDraft() {
  showEditor.value = true
  await nextTick()
  if (dirty.value && lastField?.isConnected) lastField.focus()
  else title.value?.focus()
}

async function showList() {
  if (pending.value) return
  showEditor.value = false
  // On a phone the list is hidden until Vue has updated the page.
  await nextTick()
  const target = resumeButton.value ?? newButton.value
  if (target?.disabled) search.value?.focus()
  else target?.focus()
  if (matchMedia('(max-width: 760px)').matches) {
    receipt.value?.scrollIntoView?.({ block: 'nearest' })
  }
}

async function apply(action: Intent) {
  switch (action.kind) {
    case 'edit':
      if (action.note?.id !== original.value?.id || !action.note) edit(action.note)
      status.value = ''
      await showDraft()
      break
    case 'close':
      edit(null)
      emit('close')
      break
    case 'delete':
      if (await remove(action.note)) await showList()
      break
  }
}

async function request(action: Intent) {
  if (pending.value) return
  const same = action.kind === 'edit' && action.note && action.note.id === original.value?.id
  if (action.kind === 'delete' || (dirty.value && !same)) {
    intent.value = action
    await nextTick()
    dialog.value?.showModal()
    cancel.value?.focus()
  } else await apply(action)
}

function dismiss() {
  dialog.value?.close()
  intent.value = null
}

async function confirmAction() {
  const action = intent.value
  dismiss()
  if (action) await apply(action)
}

async function submit(copy = false) {
  const origin = document.activeElement
  const saved = await save(copy)
  await nextTick()
  // A saved note moves to the top of the list, so show that end of it.
  if (saved && index.value) index.value.scrollTop = 0
  // The browser drops the focus of a button that is disabled or removed during the save. A field
  // is only read-only in that time and keeps both focus and selection.
  if (document.activeElement !== document.body) return
  if (!saved && stale.value) copyButton.value?.focus()
  else if (origin instanceof HTMLButtonElement && origin.isConnected && !origin.disabled)
    origin.focus({ preventScroll: true })
  else if (saved) (lastField ?? body.value)?.focus({ preventScroll: true })
}

async function reloadDraft() {
  reload()
  await nextTick()
  title.value?.focus()
}

function download() {
  exportIssue.value = ''
  try {
    const data = new Blob([exportNotes(notes.value)], { type: 'application/json' })
    const url = URL.createObjectURL(data)
    try {
      const link = document.createElement('a')
      link.href = url
      link.download = `meridian-notes-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      status.value = 'Exported saved notes'
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    exportIssue.value = 'Couldn’t export your notes. Check browser downloads and try again.'
  }
}

function warn(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = true
}

function shortcut(event: KeyboardEvent) {
  if (!enabled.value || dialog.value?.open || event.defaultPrevented || event.isComposing) return
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    if (canSave.value && !stale.value)
      submit().catch(() => {
        issue.value = 'Couldn’t save. Try again.'
      })
  } else if (
    event.key === 'Escape' &&
    showEditor.value &&
    matchMedia('(max-width: 760px)').matches
  ) {
    event.preventDefault()
    showList().catch(() => {
      issue.value = 'Couldn’t return to the notes list. Try again.'
    })
  }
}

watch(dirty, (changed) => {
  if (changed) {
    status.value = ''
    window.addEventListener('beforeunload', warn)
  } else window.removeEventListener('beforeunload', warn)
})
watch(enabled, (allowed) => {
  if (!allowed) {
    lastField = undefined
    dismiss()
  }
})
onMounted(() => window.addEventListener('keydown', shortcut))
onUnmounted(() => {
  window.removeEventListener('beforeunload', warn)
  window.removeEventListener('keydown', shortcut)
})
</script>

<template>
  <div class="journal">
    <header class="journal-head">
      <span class="brand"><StationMark class="lit" label="Notes" :size="34" /></span>
      <h1>Personal Notes</h1>
      <span class="privacy"
        ><UiIcon name="private" :size="16" />{{
          demo?.disclosure ?? 'Private to this device'
        }}</span
      >
      <button
        v-if="enabled"
        class="quiet export"
        type="button"
        :disabled="!notes.length || !!readIssue || pending"
        @click="download"
      >
        <UiIcon name="download" /> Export notes
      </button>
      <button
        type="button"
        class="secondary"
        :disabled="pending"
        @click="request({ kind: 'close' })"
      >
        <UiIcon name="close" /> Close notes
      </button>
    </header>
    <main
      v-if="!enabled"
      class="unavailable"
      :class="{ waiting: settings.pending.value && !settings.issue.value }"
    >
      <p v-if="settings.issue.value" role="alert" class="error">{{ settings.issue.value }}</p>
      <p v-else-if="settings.pending.value" class="late">Checking settings…</p>
      <p v-else>
        Turn on Meridian and Personal Notes in the extension toolbar to write here. Your saved notes
        are still here.
      </p>
      <button v-if="settings.issue.value" class="secondary" type="button" @click="settings.retry">
        Retry
      </button>
    </main>
    <main v-else class="log-main" :class="{ editing: showEditor }">
      <p v-if="exportIssue" class="problem" role="alert">
        <UiIcon name="warning" />{{ exportIssue }}
      </p>
      <div v-if="readIssue" class="problem" role="alert">
        <UiIcon name="warning" />{{ readIssue }}
        <button type="button" class="secondary" @click="retry">Retry</button>
      </div>
      <div class="book" :aria-busy="loading && !readIssue">
        <section ref="index" class="index" aria-label="Saved notes">
          <div class="index-actions">
            <label class="text-field">
              <UiIcon name="search" />
              <input
                ref="search"
                v-model="query"
                type="search"
                aria-label="Search notes"
                placeholder="Search"
              />
            </label>
            <button
              ref="newButton"
              class="secondary"
              type="button"
              :disabled="fixed"
              @click="request({ kind: 'edit', note: null })"
            >
              <UiIcon name="plus" /> New note
            </button>
            <button
              v-if="dirty"
              ref="resumeButton"
              class="secondary resume-draft"
              type="button"
              :disabled="pending"
              @click="showDraft"
            >
              <UiIcon name="log" /> Resume draft
            </button>
          </div>
          <div v-if="!filtered.length && !readIssue && !loading" class="no-notes">
            <StationMark label="Notes" :size="40" />
            <p>
              {{
                notes.length
                  ? 'No matching notes. Try a different name or label.'
                  : 'No saved notes yet. Start a note to keep track of a ship, a route or your next task.'
              }}
            </p>
          </div>
          <ul v-else>
            <li v-for="{ note, heading, excerpt } in rows" :key="note.id">
              <button
                type="button"
                class="note"
                :aria-current="original?.id === note.id ? 'true' : undefined"
                :disabled="pending"
                @click="request({ kind: 'edit', note })"
              >
                <span class="note-title">{{ heading }}</span>
                <span v-if="excerpt" class="note-preview">{{ excerpt }}</span>
                <span class="note-meta">
                  <span v-if="note.label" class="note-label"
                    ><UiIcon name="tag" :size="14" />{{ note.label }}</span
                  >
                  <time :datetime="new Date(note.updatedAt).toISOString()">{{
                    dates.format(note.updatedAt)
                  }}</time>
                </span>
              </button>
            </li>
          </ul>
        </section>

        <form
          id="note-editor"
          class="editor"
          aria-label="Note editor"
          @focusin="rememberField"
          @input="rememberField"
          @submit.prevent="submit()"
        >
          <button class="quiet to-list" type="button" :disabled="pending" @click="showList">
            <UiIcon name="left" /> Notes
          </button>
          <input
            ref="title"
            v-model="draft.title"
            class="note-heading"
            type="text"
            aria-label="Title"
            placeholder="Note title"
            :maxlength="limits.title"
            :readonly="fixed"
          />
          <label class="label-input">
            <UiIcon name="tag" :size="16" />
            <input
              v-model="draft.label"
              aria-label="Label"
              placeholder="Ship or label (optional)"
              :maxlength="limits.label"
              :readonly="fixed"
            />
          </label>
          <textarea
            ref="body"
            v-model="draft.body"
            aria-label="Note"
            :aria-describedby="room ? 'note-room' : undefined"
            :placeholder="readIssue ? undefined : 'Write a note…'"
            :maxlength="limits.body"
            :readonly="fixed"
          ></textarea>
          <p v-if="issue" class="error" role="alert"><UiIcon name="warning" />{{ issue }}</p>
          <div v-if="stale" class="conflict" role="alert">
            <p>
              <UiIcon name="warning" />This note changed in another tab. Keep your draft as a new
              note or reload the latest version.
            </p>
            <button
              ref="copyButton"
              class="primary"
              type="button"
              :disabled="!canSave"
              @click="submit(true)"
            >
              Save as new
            </button>
            <button class="secondary" type="button" @click="reloadDraft">Reload latest</button>
          </div>
        </form>

        <!-- Outside the form: on a phone it reports a deletion while the form is hidden. -->
        <div class="editor-foot">
          <template v-if="!stale">
            <button class="primary" type="submit" form="note-editor" :disabled="!canSave">
              <UiIcon name="check" />Save note
            </button>
            <span role="status">
              <span v-if="!progress && status" ref="receipt" class="saved-state">
                <UiIcon name="check" :size="19" />{{ status }}
              </span>
              <template v-else>{{ progress }}</template>
              <span v-if="loading && !readIssue" class="late">Opening your notes…</span>
            </span>
            <span v-if="original && !progress && !status" class="saved-on">
              Last saved {{ dates.format(original.updatedAt) }}
            </span>
          </template>
          <span v-if="room" id="note-room" class="room">{{ room }}</span>
          <button
            v-if="original"
            type="button"
            class="key danger delete"
            :disabled="!!readIssue || pending || stale"
            @click="request({ kind: 'delete', note: original })"
          >
            <UiIcon name="delete" :size="16" /> Delete
          </button>
        </div>
      </div>
    </main>

    <dialog
      ref="dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-details"
      @cancel.prevent="dismiss"
    >
      <h2 id="confirm-title">{{ deleting ? 'Delete this note?' : 'Discard unsaved changes?' }}</h2>
      <p id="confirm-details">
        {{
          deleting
            ? 'The note and any unsaved changes will be deleted from this device.'
            : 'Your latest changes haven’t been saved.'
        }}
      </p>
      <div class="confirm-actions">
        <button ref="cancel" class="secondary" type="button" @click="dismiss">Cancel</button>
        <button class="primary danger" type="button" @click="confirmAction">
          {{ deleting ? 'Delete note' : 'Discard changes' }}
        </button>
      </div>
    </dialog>
  </div>
</template>

<style scoped src="./log.css"></style>
