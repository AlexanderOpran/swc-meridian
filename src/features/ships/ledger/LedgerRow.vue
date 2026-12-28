<script setup lang="ts" generic="T extends Entry">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { previewIntent } from '../../../integration/floating'
import UiIcon from '../../../ui/UiIcon.vue'
import ArtCanvas from '../../screens/ArtCanvas.vue'
import LedgerCell from './LedgerCell.vue'
import LedgerMark from './LedgerMark.vue'
import type { Column, Entry, Slot } from './model'

const props = defineProps<{
  entry: T
  columns: readonly (Column<T> & { slot: Slot })[]
  /** Tab reaches only this row. The arrow keys move on from it. */
  current: boolean
  pinned: boolean
  /** The reading shows this row, as a preview or pinned. */
  shown: boolean
  checked: boolean
}>()
const emit = defineEmits<{ pin: []; check: []; peek: []; leave: [] }>()
const opener = useTemplateRef<HTMLButtonElement>('opener')

// The page can refuse a check, so the box always repeats the state of the original.
function toggle(event: Event) {
  emit('check')
  if (event.target instanceof HTMLInputElement)
    event.target.checked = props.entry.check?.on() ?? false
}

// Focus has to rest on a row before its preview opens, so walking along the rows opens nothing.
let rest: number | undefined
function settle() {
  const focused = opener.value?.matches(':focus-visible') && !opener.value.matches(':hover')
  if (focused) rest = window.setTimeout(() => emit('peek'), 320)
  else emit('peek')
}
const stir = () => window.clearTimeout(rest)

let release: (() => void) | undefined
onMounted(() => {
  if (opener.value) release = previewIntent(opener.value, settle, () => emit('leave'))
})
onBeforeUnmount(() => {
  stir()
  release?.()
})
</script>

<template>
  <div
    class="row"
    role="row"
    :class="{ moored: entry.moored, pinned, shown, checked, alarmed: entry.alarms.length }"
    :data-row="entry.key"
  >
    <span class="row-check" role="cell">
      <input
        v-if="entry.check"
        class="check-key"
        type="checkbox"
        data-meridian-check=""
        data-stop="check"
        :checked="checked"
        :disabled="!entry.check.enabled"
        :tabindex="current ? 0 : -1"
        :aria-label="'Select ' + entry.name"
        @change="toggle"
      />
    </span>
    <span class="row-head" role="rowheader">
      <!-- CSS stretches this button over the whole row. -->
      <button
        ref="opener"
        class="row-open"
        type="button"
        data-stop="open"
        :tabindex="current ? 0 : -1"
        :aria-pressed="pinned"
        @blur="stir"
        @click="(stir(), emit('pin'))"
      >
        <span class="row-figure">
          <span v-if="entry.art" class="frame"><ArtCanvas :paint="entry.art.thumb" /></span>
          <LedgerMark v-if="entry.alarms.length" class="row-alarm" name="warning" :size="15" />
        </span>
        <strong class="row-name">{{ entry.name }}<span class="spoken">,</span></strong>
        <span class="row-kind"
          >{{ entry.kind }}<span v-if="entry.alarms.length" class="spoken">,</span></span
        >
        <span v-if="entry.alarms.length" class="spoken">{{ entry.alarms.join(', ') }}</span>
      </button>
    </span>
    <span
      v-for="column in columns"
      :key="column.name"
      class="cell"
      :class="column.slot"
      role="cell"
    >
      <LedgerCell
        :cell="column.read(entry)"
        :about="'for ' + entry.name"
        :mark="column.mark"
        :rare="column.rare"
        :current="current"
      />
    </span>
    <UiIcon class="row-more" name="right" :size="16" />
  </div>
</template>
