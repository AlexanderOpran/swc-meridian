<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch, watchPostEffect } from 'vue'
import { floatBeside } from '../../integration/floating'
import type { ItemsController } from '../../integration/items'
import BearingSight from '../../ui/BearingSight.vue'
import SolidGlyph from '../../ui/SolidGlyph.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ItemPortrait from './ItemPortrait.vue'
import ItemStatusLines from './ItemStatusLines.vue'
import StopLine from './StopLine.vue'
import WorldMark from './WorldMark.vue'
import { backdrop } from './worlds'
import { readStatus } from './facts'
import { readGauge } from './gauge'
import type { Item } from './model'
import { needsAttention, placeOf, stopOf } from './locations'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const panel = useTemplateRef<HTMLElement>('panel')
const view = computed(() => props.controller.state.value)
const preview = computed(() => props.controller.preview.value)
const active = computed(
  () => view.value.active ?? view.value.items.find((item) => item.key === preview.value?.key),
)
const sequence = computed(() =>
  view.value.reviewingWarnings ? view.value.items.filter(needsAttention) : view.value.matches,
)
const currentIndex = computed(() =>
  sequence.value.findIndex((item) => item.key === active.value?.key),
)
const paging = computed(() => currentIndex.value >= 0 && sequence.value.length > 1)
const origin = computed(() => props.controller.anchor.value ?? preview.value?.anchor)

function open(item?: Item) {
  if (!item) return
  props.controller.inspect({ kind: 'item', key: item.key, warnings: view.value.reviewingWarnings })
}

function dismiss(restore: boolean) {
  if (preview.value) props.controller.endPreview()
  else props.controller.close(restore)
}

// Return to the item at the panel boundary. The details portal lives after
// the game form in DOM order, so native Tab would skip to an unrelated action.
function step(event: KeyboardEvent) {
  if (
    preview.value ||
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return
  if (event.key === 'Tab' && panel.value) {
    const controls = Array.from(
      panel.value.querySelectorAll<HTMLElement>('button:enabled, a[href], [tabindex="0"]'),
    ).filter((control) => control.checkVisibility?.() ?? true)
    const edge = controls.at(event.shiftKey ? 0 : -1)
    if (event.target !== edge) return
    event.preventDefault()
    event.stopPropagation()
    dismiss(true)
    return
  }
  // The page behind the reading must not move while a player reads on.
  const lines = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
  if (lines && scrolls.value && !event.shiftKey) {
    event.preventDefault()
    sheet.value?.scrollBy({ top: lines * 60 })
    return
  }
  if (!paging.value || event.shiftKey) return
  const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  if (!delta) return
  event.preventDefault()
  event.stopPropagation()
  open(sequence.value[currentIndex.value + delta])
}

// The state of the item comes right after its name. A warning is the reason to stop here,
// and the reading that caused it belongs to the same place.
const status = computed(() => active.value?.status ?? [])
const parts = computed(() => readStatus({ status: status.value }))
const home = computed(() => active.value && stopOf(active.value))
/** A warning asks what to do next. Often something of the same type elsewhere is the answer. */
const spares = computed(() => {
  const item = active.value
  if (!item || !parts.value.alerts.length) return []
  return view.value.items
    .filter((other) => other.type === item.type && other.key !== item.key && !needsAttention(other))
    .slice(0, 3)
    .map((other) => ({
      key: other.key,
      name: other.name,
      where: placeOf(other),
      reading: other.status.find((line) => readGauge(line, other.status))?.text ?? '',
    }))
})

/** What an action would affect, said beside the item it might not include. */
const scope = computed(() => {
  const total = view.value.selected.length + view.value.hiddenChecks
  if (!active.value || !total) return undefined
  const others = total - Number(active.value.selected)
  if (!active.value.selected)
    return ['Not selected. ', others + (others === 1 ? ' other is' : ' others are') + ' selected']
  return ['Selected' + (others ? ' with ' + others + (others === 1 ? ' other' : ' others') : '')]
})

/** On a phone the reading is a sheet. The card it describes stays in the open part above it. */
function clearCard() {
  const reading = panel.value
  if (reading?.hasAttribute('data-sheet')) props.controller.uncover(reading.offsetHeight)
}

/** Facts that need more height than the window has can be reached from the keyboard. */
const sheet = useTemplateRef<HTMLElement>('facts')
const scrolls = ref(false)
watchPostEffect((cleanup) => {
  const list = sheet.value
  // Another item brings other facts, and the sheet can keep its height while they change.
  if (!list || !active.value || typeof ResizeObserver === 'undefined') return
  const measure = () => {
    scrolls.value = !preview.value && list.scrollHeight > list.clientHeight + 1
  }
  const observer = new ResizeObserver(measure)
  observer.observe(list)
  for (const part of list.children) observer.observe(part)
  cleanup(() => observer.disconnect())
})
watch(
  () => active.value?.key,
  () => {
    if (sheet.value) sheet.value.scrollTop = 0
    clearCard()
  },
  { flush: 'post' },
)

watchPostEffect((cleanup) => {
  const reading = panel.value
  const anchor = origin.value
  if (!reading || !anchor) return
  const { reference, berth } = props.controller.berth(anchor)
  const release = floatBeside(anchor, reading, dismiss, reference, berth)
  function leave() {
    if (preview.value && !anchor?.matches(':hover, :focus-visible')) props.controller.endPreview()
  }
  // Another window size can take away the control in use. Keep the focus in the reading.
  function resettle() {
    if (!reading?.matches(':focus-within')) return
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (reading.isConnected && !reading.matches(':focus-within'))
          reading.querySelector<HTMLElement>('.return-to-list')?.focus({ preventScroll: true })
      }),
    )
  }
  // Outside this effect. Clearing the card reads all state, and no later change may scroll again.
  nextTick(clearCard).catch(reportError)
  window.addEventListener('resize', resettle)
  reading.addEventListener('pointerleave', leave)
  reading.addEventListener('keydown', step)
  cleanup(() => {
    window.removeEventListener('resize', resettle)
    reading.removeEventListener('pointerleave', leave)
    reading.removeEventListener('keydown', step)
    release(true)
  })
})
</script>

<template>
  <!-- A preview and the pinned reading are one panel. Pinning only changes its last row. -->
  <div
    v-if="active"
    ref="panel"
    popover="manual"
    class="floating-detail item-inspection"
    :class="{ preview: !!preview }"
    :role="preview ? 'tooltip' : 'dialog'"
    :aria-label="preview ? undefined : 'Item details'"
  >
    <!-- First in the document and last on the panel. Tab goes from here on into the facts. -->
    <p v-if="preview" class="reading-foot pin-cue">
      <template v-if="preview.anchor.matches(':focus-visible')">
        <span><kbd>Enter</kbd> pins</span>
        <span><kbd>Arrow keys</kbd> move</span>
      </template>
      <template v-else>
        <span><UiIcon name="pin" :size="15" /> Inspect pins this</span>
        <span v-if="preview.anchor.closest('a')"
          ><UiIcon name="external" :size="14" /> The picture opens larger</span
        >
      </template>
    </p>
    <div v-else class="reading-foot">
      <button
        class="icon-button return-to-list"
        type="button"
        aria-label="Back to items"
        title="Back to items (Esc)"
        aria-keyshortcuts="Escape"
        @click="controller.close()"
      >
        <UiIcon name="close" :size="17" />
      </button>
      <span class="esc-cue" aria-hidden="true"><kbd>Esc</kbd> closes</span>
      <div v-if="paging" class="step-controls">
        <button
          type="button"
          class="icon-button"
          aria-label="Previous item"
          aria-keyshortcuts="ArrowLeft"
          title="Previous item (Left arrow)"
          :disabled="currentIndex === 0"
          @click="open(sequence[currentIndex - 1])"
        >
          <UiIcon name="left" />
        </button>
        <span class="step-count">
          {{ currentIndex + 1 }} of {{ sequence.length }}
          <span v-if="view.reviewingWarnings" class="spoken">items with warnings</span>
        </span>
        <button
          type="button"
          class="icon-button"
          aria-label="Next item"
          aria-keyshortcuts="ArrowRight"
          title="Next item (Right arrow)"
          :disabled="currentIndex === sequence.length - 1"
          @click="open(sequence[currentIndex + 1])"
        >
          <UiIcon name="right" />
        </button>
      </div>
      <button
        v-if="tools"
        type="button"
        class="quiet log-action"
        aria-label="Open Captain’s Log"
        title="Open Captain’s Log"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <UiIcon name="log" :size="17" /> <span>Log</span>
      </button>
    </div>
    <div
      ref="facts"
      class="item-detail"
      :role="scrolls ? 'group' : undefined"
      :aria-label="scrolls ? 'Facts' : undefined"
      :tabindex="scrolls ? 0 : undefined"
    >
      <!-- The object stands in the light of its place, or in amber when it needs attention. -->
      <div
        class="stage"
        :class="{ alert: parts.alerts.length, bare: !active.artwork }"
        :data-meridian-tone="backdrop(controller.placeFace(placeOf(active))).tone"
      >
        <SolidGlyph
          class="stage-world"
          :art="backdrop(controller.placeFace(placeOf(active)))"
          :size="190"
        />
        <div class="item-identity" aria-live="polite">
          <h2>{{ active.name }}</h2>
          <p>{{ active.type }}</p>
          <span v-if="scope" class="check-state" :class="{ unmarked: !active.selected }">
            <UiIcon v-if="active.selected" name="check" :size="15" />
            <span v-for="part in scope" :key="part">{{ part }}</span>
          </span>
        </div>
        <div v-if="active.artwork" :key="active.key" class="artwork">
          <BearingSight v-if="!preview" />
          <ItemPortrait :item="active" :paint="controller.paint" />
        </div>
      </div>
      <div
        v-if="parts.alerts.length || parts.condition || parts.measured.length"
        class="item-state"
        :class="{ alert: parts.alerts.length }"
      >
        <p v-for="alert in parts.alerts" :key="alert.text" class="item-alert">
          <UiIcon name="warning" :size="18" /> <span>{{ alert.text }}</span>
        </p>
        <p v-if="parts.condition">{{ parts.condition.text }}</p>
        <ItemStatusLines v-if="parts.measured.length" :lines="parts.measured" :all="status" />
      </div>
      <div v-if="spares.length" class="spares">
        <p>Same type, no warning</p>
        <div>
          <component
            :is="preview ? 'span' : 'button'"
            v-for="spare in spares"
            :key="spare.key"
            class="spare"
            :type="preview ? undefined : 'button'"
            @click="preview || controller.visit(spare.key)"
          >
            <UiIcon v-if="!preview" name="right" :size="15" />
            <strong>{{ spare.name }}</strong>
            <span
              >{{ spare.where }}<template v-if="spare.where && spare.reading"> · </template
              >{{ spare.reading }}</span
            >
          </component>
        </div>
      </div>
      <dl v-if="active.location.length || active.notes.length || parts.facts.length">
        <div v-for="fact in parts.facts" :key="fact.line.text">
          <dt>{{ fact.label }}</dt>
          <dd><ItemStatusLines :lines="[fact.line]" :all="status" /></dd>
        </div>
        <div v-for="(stop, index) in active.location" :key="index">
          <dt>{{ stop.label || 'Location' }}</dt>
          <dd :class="{ 'reading-place': stop === home }">
            <WorldMark
              v-if="stop === home"
              :place="controller.placeFace(placeOf(active))"
              :size="18"
            />
            <StopLine :stop="stop" :still="!!preview" />
          </dd>
        </div>
        <div v-for="note in active.notes" :key="note.label">
          <dt>{{ note.label }}</dt>
          <dd>{{ note.value }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>
