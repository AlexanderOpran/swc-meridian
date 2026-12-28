<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watchPostEffect } from 'vue'
import { floatBeside } from '../../integration/floating'
import UiIcon from '../../ui/UiIcon.vue'
import LedgerStep from './ledger/LedgerStep.vue'
import { count, titled, type Noun } from './ledger/model'
import { leadStep, sortedSteps, type Ship } from './model'
import ShipCondition from './ShipCondition.vue'
import ShipFigure from './ShipFigure.vue'
import ShipPeople from './ShipPeople.vue'
import ShipPlace from './ShipPlace.vue'

// The preview and the pinned reading are one panel. Pinning only swaps the hint at its foot for keys.
const props = defineProps<{
  ship: Ship
  preview: boolean
  /** The button of the row that opened it. */
  anchor: HTMLElement
  selected: boolean
  /** How many others are selected. */
  others: number
  noun: Noun
  /** The emblem number of its place. */
  face: number
}>()
const emit = defineEmits<{ dismiss: []; size: [height: number] }>()
const panel = useTemplateRef<HTMLElement>('panel')
const facts = useTemplateRef<HTMLElement>('facts')
/** Facts that don't fit scroll, so they need a tab stop. */
const scrolls = ref(false)

const steps = computed(() => sortedSteps(props.ship.steps))
const lead = computed(() => leadStep(props.ship.steps))
const cue = computed(() => {
  const open = steps.value.filter((step) => step.enabled).map((step) => step.label)
  return open.length ? `Press the row for ${open.join(', ')}` : 'Press the row to keep this open'
})
/** Whether the action in the dock would include this ship. */
const scope = computed(() => {
  const { selected, others, noun } = props
  if (selected) return others ? `Selected with ${others} more` : 'Selected'
  if (!others) return ''
  return `Not selected. ${count(others, { one: `other ${noun.one} is`, many: `other ${noun.many} are` })}`
})

watchPostEffect((cleanup) => {
  const { anchor, preview } = props
  const reading = panel.value
  const row = anchor.closest<HTMLElement>('[data-row]')
  if (!reading || !row) return
  // It opens under the first value of the row, so the names of the other ships stay visible.
  const stacked = getComputedStyle(row).getPropertyValue('--two-lines')
  const under =
    (!stacked && [...row.querySelectorAll('.cell')].find((cell) => cell.clientWidth)) || row
  const release = floatBeside(
    anchor,
    reading,
    (restore) => {
      if (preview || restore) emit('dismiss')
    },
    row,
    { align: 'start', under },
  )
  const leave = () => {
    if (preview && !anchor.matches(':hover, :focus-visible')) emit('dismiss')
  }
  reading.addEventListener('pointerleave', leave)
  const sizes = new ResizeObserver(() => {
    const { value: list } = facts
    scrolls.value = !preview && !!list && list.scrollHeight > list.clientHeight + 1
    emit('size', reading.offsetHeight)
  })
  sizes.observe(reading)
  cleanup(() => {
    reading.removeEventListener('pointerleave', leave)
    sizes.disconnect()
    release(true)
  })
})
onBeforeUnmount(() => emit('size', 0))

defineExpose({ hovered: () => !!panel.value?.matches(':hover') })
</script>

<template>
  <div
    ref="panel"
    class="reading"
    popover="manual"
    :class="{ preview }"
    :role="preview ? 'tooltip' : 'dialog'"
    :aria-label="preview ? undefined : titled(noun.one) + ' details'"
  >
    <div
      ref="facts"
      class="reading-facts"
      :role="scrolls ? 'group' : undefined"
      :aria-label="scrolls ? 'Facts' : undefined"
      :tabindex="scrolls ? 0 : undefined"
    >
      <ShipFigure v-if="ship.art" :key="ship.key" :ship="ship" />
      <div class="reading-lead" :aria-live="preview ? undefined : 'polite'">
        <h2>{{ ship.name }}</h2>
        <p class="reading-kind">
          <span>{{ ship.kind }}</span>
          <span v-if="scope" class="reading-scope" :class="{ selected }"
            ><UiIcon v-if="selected" name="check" :size="14" />{{ scope }}</span
          >
        </p>
        <p v-if="ship.info" class="card-info">{{ ship.info }}</p>
      </div>
      <ShipCondition :gauges="ship.gauges" />
      <ShipPlace :ship="ship" :face="face" />
      <ShipPeople :ship="ship" />
    </div>
    <button
      class="reading-close close-key key"
      type="button"
      aria-keyshortcuts="Escape"
      :aria-label="'Close ' + ship.name"
      :title="'Close ' + ship.name + ' (Esc)'"
      @click="emit('dismiss')"
    >
      <UiIcon name="close" :size="16" />
    </button>
    <div class="reading-foot">
      <div class="reading-steps" :inert="preview">
        <LedgerStep
          v-for="step in steps"
          :key="step.id"
          :step="step"
          :lead="step.id === lead?.id"
        />
        <p class="card-tag">
          <span v-if="ship.more">More on the original page</span>
          <a v-if="ship.tag" :href="ship.tag.href">ID# {{ ship.tag.text }}</a>
        </p>
      </div>
      <p v-if="preview" class="reading-cue"><UiIcon name="pin" :size="15" />{{ cue }}</p>
    </div>
  </div>
</template>
