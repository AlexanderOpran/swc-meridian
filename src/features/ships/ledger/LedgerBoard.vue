<script setup lang="ts" generic="T extends Entry">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import WorldMark from '../../items/WorldMark.vue'
import LedgerMark from './LedgerMark.vue'
import LedgerRow from './LedgerRow.vue'
import { slots, tracks, type Entry, type Quay, type View } from './model'

const props = defineProps<{
  label: string
  /** The head of the first column, such as “Ship”. */
  subject: string
  views: readonly [View<T>, ...View<T>[]]
  view: string
  quays: readonly Quay<T>[]
  /** False shows one list in the order of the page. */
  grouped: boolean
  /** The emblem number of a place. */
  face: (place: string) => number
  pinned: number | null
  shown: number | null
  checked: ReadonlySet<number>
}>()
const emit = defineEmits<{
  view: [id: string]
  pin: [entry: T]
  check: [entry: T]
  peek: [entry: T]
  leave: [entry: T]
}>()
defineSlots<{ empty: () => unknown }>()

const board = useTemplateRef<HTMLElement>('board')
const columns = computed(() =>
  slots((props.views.find(({ id }) => id === props.view) ?? props.views[0]).columns),
)
/** A narrow window has room only for the columns that aren't extra. */
const layout = computed(() => ({
  '--wide': tracks(columns.value),
  '--slim': tracks(columns.value.filter(({ slot }) => slot !== 'extra')),
}))
const entries = computed(() => props.quays.flatMap((quay) => quay.entries))

const cursor = ref<number | null>(null)
const place = ref(0)
const current = computed(() =>
  entries.value.some((entry) => entry.key === cursor.value)
    ? cursor.value
    : ((entries.value[place.value] ?? entries.value.at(-1))?.key ?? null),
)

function settle(key: number) {
  cursor.value = key
  place.value = entries.value.findIndex((entry) => entry.key === key)
}

const rowOf = (key: number) => board.value?.querySelector<HTMLElement>(`[data-row="${key}"]`)

/** Focuses a row. If it is gone, the row at the same position takes the focus. */
function focus(key: number | null = cursor.value, stop = 'open') {
  nextTick()
    .then(() => {
      if (key !== null && entries.value.some((entry) => entry.key === key)) settle(key)
      const row = current.value === null ? null : rowOf(current.value)
      const target =
        row?.querySelector<HTMLElement>(`[data-stop="${stop}"]:not(:disabled)`) ??
        row?.querySelector<HTMLElement>('[data-stop="open"]')
      target?.focus({ preventScroll: true })
      row?.scrollIntoView({ block: 'nearest' })
    })
    .catch(reportError)
}

/** The dock or the sheet can cover the row that opened it. */
function reveal(key: number) {
  rowOf(key)?.scrollIntoView({ block: 'nearest' })
}
defineExpose({ focus, reveal, rowOf })

function walk(event: KeyboardEvent) {
  const { target, key } = event
  if (!(target instanceof HTMLElement) || event.altKey || event.ctrlKey || event.metaKey) return
  const row = target.closest<HTMLElement>('[data-row]')
  if (!row) return
  const view = props.views[Number(key) - 1]
  if (view) {
    event.preventDefault()
    emit('view', view.id)
    return
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const stops = Array.from(row.querySelectorAll<HTMLElement>('[data-stop]:not(:disabled)'))
    event.preventDefault()
    stops[stops.indexOf(target) + (key === 'ArrowLeft' ? -1 : 1)]?.focus()
    return
  }
  const last = entries.value.length - 1
  const from = entries.value.findIndex((entry) => String(entry.key) === row.dataset.row)
  const to = {
    ArrowDown: Math.min(last, from + 1),
    ArrowUp: Math.max(0, from - 1),
    PageDown: Math.min(last, from + 8),
    PageUp: Math.max(0, from - 8),
    Home: 0,
    End: last,
  }[key]
  const next = to === undefined ? undefined : entries.value[to]
  if (!next) return
  event.preventDefault()
  focus(next.key, target.dataset.stop)
}
function enter(event: FocusEvent) {
  const row = event.target instanceof HTMLElement && event.target.closest<HTMLElement>('[data-row]')
  if (row) settle(Number(row.dataset.row))
}
onMounted(() => {
  board.value?.addEventListener('keydown', walk)
  board.value?.addEventListener('focusin', enter)
})
onBeforeUnmount(() => {
  board.value?.removeEventListener('keydown', walk)
  board.value?.removeEventListener('focusin', enter)
})
</script>

<template>
  <div ref="board" class="board" :class="{ flat: !grouped }">
    <slot v-if="!entries.length" name="empty"></slot>
    <div v-else class="table" role="table" :aria-label="label" :style="layout">
      <div class="heads" role="rowgroup">
        <div class="heads-row" role="row">
          <span class="spoken" role="columnheader">Select</span>
          <span class="head head-subject" role="columnheader">{{ subject }}</span>
          <span
            v-for="column in columns"
            :key="column.name"
            class="head"
            :class="[column.slot, { numeric: column.numeric }]"
            role="columnheader"
          >
            <LedgerMark v-if="column.mark" :name="column.mark" :size="15" />{{ column.name }}
          </span>
        </div>
      </div>
      <div v-for="quay in quays" :key="quay.id" class="quay" role="rowgroup">
        <div v-if="grouped" class="quay-label" role="row">
          <div class="quay-words" role="rowheader">
            <WorldMark class="quay-mark" :place="face(quay.name)" :size="30" />
            <h2 class="quay-name" :title="quay.name">{{ quay.name }}</h2>
            <p v-if="quay.within" class="quay-within" :title="quay.within">{{ quay.within }}</p>
            <span class="quay-count" :class="{ part: quay.entries.length !== quay.total }"
              ><span class="spoken">, </span>{{ quay.entries.length
              }}<template v-if="quay.entries.length !== quay.total">
                of {{ quay.total }}</template
              ></span
            >
          </div>
        </div>
        <div class="berths">
          <LedgerRow
            v-for="entry in quay.entries"
            :key="entry.key"
            :entry="entry"
            :columns="columns"
            :current="current === entry.key"
            :pinned="pinned === entry.key"
            :shown="shown === entry.key"
            :checked="checked.has(entry.key)"
            @pin="emit('pin', entry)"
            @check="emit('check', entry)"
            @peek="emit('peek', entry)"
            @leave="emit('leave', entry)"
          />
        </div>
      </div>
    </div>
  </div>
</template>
