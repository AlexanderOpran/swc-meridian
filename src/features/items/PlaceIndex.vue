<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import WorldMark from './WorldMark.vue'
import type { LocationGroup } from './locations'

const props = defineProps<{
  places: LocationGroup[]
  face: (label: string) => number
  /** The places in view, asked when the index opens. The first one is the current place. */
  here: () => string[]
  /** False in the list, where items of one place can be far apart. */
  mapped: boolean
}>()
const emit = defineEmits<{ jump: [label: string] }>()
const seen = ref<string[]>([])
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

// Read the scroll position before the popover takes the focus.
function approach(event: ToggleEvent) {
  if (event.newState === 'open') seen.value = props.here()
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
    <UiIcon name="places" :size="18" />
    <span>{{ places.length }} locations</span>
    <UiIcon name="down" :size="14" />
  </button>
  <div
    id="places"
    ref="panel"
    class="place-index"
    role="dialog"
    aria-labelledby="place-title"
    popover="auto"
    @beforetoggle="approach"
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
        <button
          type="button"
          :aria-current="place.label === seen[0] ? 'location' : undefined"
          @keydown="move"
          @click="choose(place)"
        >
          <WorldMark :place="face(place.label)" :size="28" />
          <span class="place-name">
            {{ place.label || 'Location unavailable' }}
            <small
              ><span>{{ place.keys.length }} {{ place.keys.length === 1 ? 'item' : 'items' }}</span
              ><span v-if="seen.includes(place.label)"> · In view</span></small
            >
          </span>
          <span v-if="place.warnings" class="place-warnings">
            <UiIcon name="warning" :size="14" /> {{ place.warnings
            }}<span class="spoken"> with warnings</span>
          </span>
          <span v-if="place.checked" class="place-checks">
            <UiIcon name="check" :size="14" /> {{ place.checked
            }}<span class="spoken"> selected</span>
          </span>
        </button>
      </li>
    </ul>
    <p v-if="!mapped" class="place-note">
      The list keeps the game’s order. A location you choose here is picked out in it.
    </p>
  </div>
</template>
