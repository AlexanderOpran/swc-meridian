<script lang="ts">
/** The original page takes the place of this view. The way back leads to the same letter. */
const desk = { shown: null as number | null, open: false, top: 0 }
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { useScreenKeys } from '../screens/keys'
import LetterReading from './LetterReading.vue'
import SenderFace from './SenderFace.vue'
import WayKey from './WayKey.vue'
import {
  clock,
  counted,
  dayName,
  find,
  groupDays,
  nearDay,
  type Letter,
  type MailboxModel,
} from './model'

const props = defineProps<{ model: MailboxModel }>()
const list = useTemplateRef<HTMLElement>('list')
const field = useTemplateRef<HTMLInputElement>('field')
const reading = useTemplateRef<{ focus: () => void; top: () => void }>('reading')

const words = ref('')
const found = computed(() => find(props.model.letters, words.value))
const groups = computed(() => groupDays(found.value))

const shown = ref(desk.shown)
/** A small window shows the list or the letter, one at a time. */
const open = ref(desk.open)
const letter = computed(
  () =>
    props.model.letters.find(({ key }) => key === shown.value) ?? props.model.letters[0] ?? null,
)
/** One row takes part in the Tab order. The arrow keys reach the others. */
const stop = computed(() =>
  found.value.some(({ key }) => key === letter.value?.key)
    ? letter.value?.key
    : found.value[0]?.key,
)
const place = computed(() => found.value.findIndex(({ key }) => key === letter.value?.key))

const rowOf = (key: number | undefined) =>
  list.value?.querySelector<HTMLElement>(`[data-letter="${key}"]`) ?? null
const listVisible = () => !!list.value?.getClientRects().length

let pageTop = desk.top
async function read(entry: Letter, whole = true) {
  if (whole && !open.value) pageTop = window.scrollY
  shown.value = entry.key
  if (whole) open.value = true
  await nextTick()
  if (listVisible()) {
    rowOf(entry.key)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    return
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
  reading.value?.focus()
}
async function back() {
  open.value = false
  await nextTick()
  window.scrollTo({ top: pageTop, behavior: 'instant' })
  rowOf(letter.value?.key)?.focus({ preventScroll: true })
}
watch(
  () => letter.value?.key,
  () => reading.value?.top(),
  { flush: 'post' },
)

function step(by: 1 | -1) {
  const next = found.value[place.value + by]
  if (next) read(next, open.value).catch(reportError)
}
async function walk(event: KeyboardEvent) {
  const last = found.value.length - 1
  const to = {
    ArrowDown: Math.min(last, place.value + 1),
    ArrowUp: Math.max(0, place.value - 1),
    Home: 0,
    End: last,
  }[event.key]
  const next = to === undefined ? undefined : found.value[to]
  if (!next || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  await read(next, false)
  rowOf(next.key)?.focus({ preventScroll: true })
}
useScreenKeys((event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const typing = event.composedPath()[0] === field.value
  if (event.key === 'Escape') {
    if (typing && words.value) words.value = ''
    else if (open.value && !listVisible()) back().catch(reportError)
    else return
    event.preventDefault()
  } else if (!typing && ['j', 'k'].includes(event.key.toLowerCase())) {
    event.preventDefault()
    step(event.key.toLowerCase() === 'j' ? 1 : -1)
  }
})

// Delete acts at once, and the next letter comes to lie under the same key. A second press that was
// meant for the first letter must not reach it.
let removed: { key: number; who: string } | null = null
let arrived = -Infinity
const gone = ref('')
function remove(entry: Letter) {
  if (performance.now() - arrived < 900) return
  removed = { key: entry.key, who: entry.who }
  entry.remove?.press()
}
watch(
  () => props.model.letters,
  async (now, before) => {
    const key = shown.value ?? before[0]?.key
    const index = before.findIndex((entry) => entry.key === key)
    if (index < 0 || now.some((entry) => entry.key === key)) return
    arrived = performance.now()
    if (removed && removed.key === key) gone.value = `The message from ${removed.who} is gone.`
    removed = null
    const next = now[index] ?? now.at(-1)
    shown.value = next?.key ?? null
    if (!listVisible()) {
      await back()
      return
    }
    await nextTick()
    const row = rowOf(next?.key)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  },
)

/** Meridian's own key above this view shows the original page. This one also leads to the letter. */
async function original(event: MouseEvent, entry: Letter) {
  const key = event.currentTarget
  const toggle =
    key instanceof HTMLElement
      ? key.closest('.screen')?.querySelector<HTMLElement>('.original')
      : null
  if (!toggle) return
  toggle.click()
  await nextTick()
  toggle.focus({ preventScroll: true })
  entry.reveal()
}

onMounted(() => {
  const row = desk.shown === null ? null : rowOf(desk.shown)
  row?.scrollIntoView({ block: 'center', behavior: 'instant' })
})
onBeforeUnmount(() => {
  Object.assign(desk, { shown: shown.value, open: open.value, top: pageTop })
})
</script>

<template>
  <div
    class="mail"
    :class="{ open: open && letter, chosen: shown !== null, bare: !model.letters.length }"
  >
    <p class="spoken" role="status">{{ gone }}</p>
    <div v-if="!model.letters.length" class="empty">
      <UiIcon name="messages" :size="34" />
      <p v-for="note in model.notes" :key="note">{{ note }}</p>
      <p v-if="!model.notes.length">No messages here.</p>
      <p v-if="model.span" class="span-note">{{ model.span }}</p>
      <WayKey v-if="model.older" class="key" :way="model.older" />
    </div>
    <template v-else>
      <section class="mail-list" aria-label="Message list">
        <div class="mail-find">
          <label class="text-field"
            ><UiIcon name="search" :size="17" /><span class="spoken">Find in these messages</span
            ><input ref="field" v-model="words" type="text" placeholder="Find" autocomplete="off"
          /></label>
          <p class="mail-count" role="status">
            <template v-if="words.trim()"
              >{{ found.length }} of {{ model.letters.length }}</template
            >
            <template v-else>{{ counted(model.letters.length, 'message') }}</template>
          </p>
        </div>
        <div ref="list" class="mail-rows">
          <p v-for="note in model.notes" :key="note" class="span-note">{{ note }}</p>
          <section v-for="group in groups" :key="group.id" class="mail-day">
            <h2 class="day">
              <template v-if="group.at === null">Time not known</template>
              <template v-else
                >{{ dayName(group.at, model.now) }}
                <small>{{ nearDay(group.at, model.now) }}</small></template
              >
            </h2>
            <button
              v-for="entry in group.entries"
              :key="entry.key"
              class="row"
              type="button"
              :data-letter="entry.key"
              :tabindex="stop === entry.key ? 0 : -1"
              :aria-current="letter?.key === entry.key ? 'true' : undefined"
              @click="read(entry)"
              @keydown="walk"
            >
              <SenderFace :name="entry.who" :face="entry.face" />
              <span class="row-who">{{ entry.who }}</span>
              <span class="row-time"
                ><span class="spoken">, </span
                >{{ entry.at === null ? entry.time : clock(entry.at) }}</span
              >
              <span class="row-words"
                ><span class="spoken">, </span
                >{{ entry.opening || 'No words, see the original' }}</span
              >
            </button>
          </section>
          <p v-if="!found.length" class="none">No message here has these words.</p>
          <footer v-if="model.span || model.older" class="mail-foot">
            <p class="span-note">{{ model.span }}</p>
            <WayKey v-if="model.older" class="key" :way="model.older" />
          </footer>
        </div>
      </section>
      <LetterReading
        v-if="letter"
        ref="reading"
        :letter="letter"
        :now="model.now"
        :newer="place > 0"
        :older="place >= 0 && place < found.length - 1"
        @back="back"
        @step="step"
        @remove="remove(letter)"
        @original="original($event, letter)"
      />
    </template>
  </div>
</template>
