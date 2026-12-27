<script setup lang="ts">
import { useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { placeMarks } from './faces'
import type { LocationGroup } from './locations'

defineProps<{ places: LocationGroup[]; face: (label: string) => number }>()
const emit = defineEmits<{ jump: [label: string] }>()
const panel = useTemplateRef<HTMLElement>('panel')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')

function close() {
  panel.value?.hidePopover()
  trigger.value?.focus({ preventScroll: true })
}

function choose(place: LocationGroup) {
  panel.value?.hidePopover()
  emit('jump', place.label)
}

function enter() {
  if (!panel.value?.matches(':popover-open')) return
  panel.value.querySelector<HTMLButtonElement>('li button')?.focus({ preventScroll: true })
  panel.value.scrollTop = 0
}

function move(event: KeyboardEvent) {
  if (
    !panel.value ||
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return
  if (!(event.target instanceof HTMLButtonElement)) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  const stops = Array.from(panel.value.querySelectorAll<HTMLButtonElement>('li button'))
  const here = stops.indexOf(event.target)
  let next = here
  if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = stops.length - 1
  else if (event.key === 'ArrowDown') next = (here + 1) % stops.length
  else if (event.key === 'ArrowUp') next = here <= 0 ? stops.length - 1 : here - 1
  else return
  event.preventDefault()
  event.stopPropagation()
  stops[next]?.focus()
}
</script>

<template>
  <button
    ref="trigger"
    type="button"
    class="secondary jump-place"
    popovertarget="places"
    aria-haspopup="dialog"
    :aria-label="'Jump to location, ' + places.length + ' locations'"
    title="Jump to location"
  >
    <UiIcon name="places" :size="19" />
    <span>{{ places.length }} locations</span>
    <UiIcon name="down" :size="15" />
  </button>
  <div
    id="places"
    ref="panel"
    class="place-index"
    role="dialog"
    aria-labelledby="place-title"
    popover="auto"
    @toggle="enter"
  >
    <div class="place-title">
      <h2 id="place-title">Jump to location</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close locations"
        @keydown="move"
        @click="close"
      >
        <UiIcon name="close" :size="18" />
      </button>
    </div>
    <ul>
      <li v-for="place in places" :key="place.label">
        <button type="button" @keydown="move" @click="choose(place)">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            class="location-emblem"
            v-bind="{
              'data-face': face(place.label) % placeMarks.length,
              'data-orbit': face(place.label) % 4,
            }"
          >
            <path
              v-for="line in placeMarks[face(place.label) % placeMarks.length]"
              :key="line"
              :d="line"
            />
          </svg>
          <span>
            {{ place.label || 'Location unavailable' }}
            <small v-if="place.warnings">
              <UiIcon name="warning" :size="15" /> {{ place.warnings }} with warnings
            </small>
          </span>
          <span class="place-count"
            >{{ place.keys.length }} {{ place.keys.length === 1 ? 'item' : 'items' }}</span
          >
          <UiIcon name="right" :size="16" />
        </button>
      </li>
    </ul>
  </div>
</template>
