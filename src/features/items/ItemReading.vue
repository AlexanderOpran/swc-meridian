<script setup lang="ts">
import { computed, useTemplateRef, watch, watchPostEffect } from 'vue'
import { floatBeside } from '../../integration/floating'
import type { ItemsController } from '../../integration/items'
import BearingSight from '../../ui/BearingSight.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ItemPortrait from './ItemPortrait.vue'
import ItemStatusLines from './ItemStatusLines.vue'
import type { Item } from './model'
import { needsAttention } from './locations'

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
    const controls = panel.value.querySelectorAll('button:enabled')
    const edge = controls.item(event.shiftKey ? 0 : controls.length - 1)
    if (event.target !== edge) return
    event.preventDefault()
    event.stopPropagation()
    dismiss(true)
    return
  }
  if (!paging.value || event.shiftKey) return
  const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  if (!delta) return
  event.preventDefault()
  event.stopPropagation()
  open(sequence.value[currentIndex.value + delta])
}

const facts = useTemplateRef<HTMLElement>('facts')
watch(
  () => active.value?.key,
  () => {
    if (facts.value) facts.value.scrollTop = 0
  },
  { flush: 'post' },
)

watchPostEffect((cleanup) => {
  const reading = panel.value
  const anchor = origin.value
  if (!reading || !anchor) return
  const release = floatBeside(anchor, reading, dismiss, props.controller.reference(anchor))
  function leave() {
    if (preview.value && !anchor?.matches(':hover, :focus-visible')) props.controller.endPreview()
  }
  reading.addEventListener('pointerleave', leave)
  reading.addEventListener('keydown', step)
  cleanup(() => {
    reading.removeEventListener('pointerleave', leave)
    reading.removeEventListener('keydown', step)
    release()
  })
})
</script>

<template>
  <div
    v-if="active"
    ref="panel"
    popover="manual"
    class="floating-detail item-inspection"
    :class="{ preview: !!preview, paged: !preview && paging }"
    :role="preview ? 'tooltip' : 'dialog'"
    :aria-label="preview ? undefined : 'Item details'"
  >
    <div v-if="!preview" class="inspector-bar">
      <button class="quiet return-to-list" type="button" @click="controller.close()">
        <UiIcon name="back" /> Back to items
      </button>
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
        <span>{{ currentIndex + 1 }} of {{ sequence.length }}</span>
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
    </div>

    <p v-if="view.reviewingWarnings && needsAttention(active)" class="warning-route">
      <UiIcon name="warning" :size="16" /> Items with warnings
    </p>
    <div ref="facts" class="item-detail">
      <div v-if="active.artwork" :key="active.key" class="artwork">
        <BearingSight v-if="!preview" />
        <ItemPortrait :item="active" :paint="controller.paint" />
      </div>
      <div class="item-identity" aria-live="polite">
        <h2>{{ active.name }}</h2>
        <p>{{ active.type }}</p>
        <span
          v-if="active.selected || view.selected.length"
          class="ship-status"
          :class="{ unmarked: !active.selected }"
        >
          <UiIcon v-if="active.selected" name="check" :size="16" />
          {{ active.selected ? 'Selected on this page' : 'Not selected for actions' }}
        </span>
      </div>
      <dl v-if="active.location.length || active.status.length">
        <div v-if="active.status.length">
          <dt>Status</dt>
          <dd><ItemStatusLines :lines="active.status" /></dd>
        </div>
        <div v-if="active.location.length">
          <dt>Location</dt>
          <dd>{{ active.location.join('\n') }}</dd>
        </div>
      </dl>
    </div>
    <p v-if="preview" class="pin-cue">
      <UiIcon name="pin" :size="15" />
      <template v-if="preview.anchor.matches(':focus-visible')">
        Press Enter to pin details
      </template>
      <template v-else>Choose Inspect to pin details</template>
    </p>
    <div v-if="tools && !preview" class="inspection-actions">
      <button
        type="button"
        class="secondary log-action"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <UiIcon name="log" /> Open Captain’s Log <UiIcon name="external" :size="16" />
      </button>
    </div>
  </div>
</template>
