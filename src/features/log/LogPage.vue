<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { PreferencesStore } from '../../settings/model'
import { useDocumentTheme } from '../../settings/useDocumentTheme'
import { usePreferences } from '../../settings/usePreferences'
import CrestMark from '../../ui/CrestMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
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

// The first line can supply a missing title. Keep long entries out of the
// list button's accessible name and avoid repeating the same text twice.
const rows = computed(() =>
  filtered.value.map((note) => {
    const text = note.body.trim().slice(0, 280)
    const name = note.title.trim()
    const heading = name || text.split('\n', 1)[0]?.slice(0, 100) || 'Untitled note'
    const excerpt = name ? text : text.slice(heading.length).trimStart()
    return { note, heading, excerpt: excerpt.slice(0, 180) }
  }),
)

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
  // The compact list is hidden until Vue has applied the new layout.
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
  // Saved notes move to the top of the index, even when editing an older entry.
  if (saved && index.value) index.value.scrollTop = 0
  // Read-only fields retain their selection during the write. Only replace focus
  // when a disabled or removed button has dropped it back onto the document.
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
      link.download = `meridian-log-${new Date().toISOString().slice(0, 10)}.json`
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
      <span class="brand"><CrestMark /></span>
      <h1>Captain’s Log</h1>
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
        <UiIcon name="back" /> Close log
      </button>
    </header>
    <main v-if="!enabled" class="unavailable">
      <p v-if="settings.issue.value" role="alert" class="error">{{ settings.issue.value }}</p>
      <p v-else-if="settings.pending.value">Checking settings…</p>
      <p v-else>
        Turn on Meridian and Personal tools in the extension toolbar to use your log. Your saved
        notes are still here.
      </p>
      <button v-if="settings.issue.value" class="secondary" type="button" @click="settings.retry">
        Retry
      </button>
    </main>
    <main v-else class="log-main" :class="{ editing: showEditor }">
      <p v-if="exportIssue" class="problem" role="alert">{{ exportIssue }}</p>
      <div v-if="readIssue" class="problem" role="alert">
        <span>{{ readIssue }}</span>
        <button type="button" class="secondary" @click="retry">Retry</button>
      </div>
      <div v-if="loading && !readIssue" role="status">Opening your log…</div>
      <div v-else class="book">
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
              :disabled="pending || !!readIssue"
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
          <p v-if="!filtered.length && !readIssue" class="no-notes">
            {{
              notes.length
                ? 'No matching notes. Try a different name or label.'
                : 'No saved notes yet. Start a note to keep track of a ship, a route or your next task.'
            }}
          </p>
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
          <div class="editor-head">
            <button class="quiet to-list" type="button" :disabled="pending" @click="showList">
              <UiIcon name="left" /> Notes
            </button>
            <span v-if="original">Last saved {{ dates.format(original.updatedAt) }}</span>
            <span v-else>New note</span>
          </div>
          <div class="titles">
            <input
              ref="title"
              v-model="draft.title"
              class="note-heading"
              type="text"
              aria-label="Title"
              placeholder="Note title"
              :maxlength="limits.title"
              :readonly="pending || !!readIssue"
            />
            <label class="text-field label-input">
              <UiIcon name="tag" :size="17" />
              <input
                v-model="draft.label"
                aria-label="Label"
                placeholder="Ship or label (optional)"
                :maxlength="limits.label"
                :readonly="pending || !!readIssue"
              />
            </label>
          </div>
          <textarea
            ref="body"
            v-model="draft.body"
            aria-label="Note"
            placeholder="Write a note…"
            :maxlength="limits.body"
            :readonly="pending || !!readIssue"
          ></textarea>
          <p v-if="issue" class="error" role="alert">{{ issue }}</p>
          <div v-if="stale" class="conflict" role="alert">
            <p>
              This note changed in another tab. Keep your draft as a new note or reload the latest
              version.
            </p>
            <button class="secondary" type="button" @click="reloadDraft">Reload latest</button>
            <button
              ref="copyButton"
              class="primary"
              type="button"
              :disabled="!canSave"
              @click="submit(true)"
            >
              Save as new
            </button>
          </div>
        </form>

        <!-- The list remains visible after a compact deletion, while the editor is hidden. -->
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
            </span>
          </template>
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
            ? 'The note and any unsaved changes will be removed from this log.'
            : 'Your latest changes haven’t been saved to the log.'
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
