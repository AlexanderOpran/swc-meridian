<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import FitMap from './FitMap.vue'
import type { Gear } from './model'

const props = defineProps<{
  gear: Gear
  held: boolean
  /** Something else is in hand, and this would take it in or be taken up. Nobody knows which. */
  shut: boolean
  checked: boolean
  sighted: boolean
  read: boolean
  /** By how much it would break a limit of the body. */
  over: string
}>()
const emit = defineEmits<{
  pick: [event: MouseEvent]
  check: []
  read: [key: HTMLElement]
  sight: [gear: Gear | null]
}>()

/** The game's own words. */
const place = computed(() => props.gear.worn && `Equipped to ${props.gear.worn}`)

/** The original box decides. This one only repeats what it says. */
function toggle(event: Event) {
  emit('check')
  if (event.target instanceof HTMLInputElement)
    event.target.checked = props.gear.check?.on() ?? false
}
function open(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) emit('read', event.currentTarget)
}
</script>

<template>
  <li
    class="gear"
    :class="{ held, checked, sighted }"
    @pointerenter="emit('sight', gear)"
    @pointerleave="emit('sight', null)"
  >
    <button
      class="gear-main"
      type="button"
      :data-gear="gear.key"
      :aria-pressed="held"
      :aria-disabled="shut || undefined"
      :title="held ? 'Put back' : shut ? 'Put back what you hold first' : 'Pick up'"
      @click="emit('pick', $event)"
      @focus="emit('sight', gear)"
      @blur="emit('sight', null)"
    >
      <span class="gear-art"
        ><ArtCanvas :paint="gear.paint" /><span v-if="held" class="gear-gone">In hand</span></span
      >
      <span class="gear-words">
        <strong>{{ gear.name }}<span class="spoken">, </span></strong>
        <span v-if="gear.type !== gear.name" class="gear-type"
          >{{ gear.type }}<span class="spoken">, </span></span
        >
        <span v-if="over" class="gear-over warning"
          ><UiIcon name="warning" :size="14" />{{ over }}<span class="spoken">, </span></span
        >
        <span v-if="place" class="gear-place">{{ place }}<span class="spoken">, </span></span>
        <!-- The figure shows one body. This is on another. -->
        <span v-if="gear.worn && gear.seat === null" class="gear-place"
          >On someone else<span class="spoken">, </span></span
        >
        <span v-for="line in gear.lines" :key="line" class="gear-line"
          >{{ line }}<span class="spoken">, </span></span
        >
        <span v-if="gear.owner" class="gear-owner"><small>Owner</small> {{ gear.owner }}</span>
      </span>
    </button>
    <div class="gear-foot">
      <span class="gear-size"><template v-if="gear.weight">{{ gear.weight.text }}</template></span>
      <span class="gear-size"><template v-if="gear.volume">{{ gear.volume.text }}</template></span>
      <FitMap v-if="gear.fits.length" :fits="gear.fits" />
      <span class="gear-ways">
        <template v-for="link in gear.links" :key="link.label">
          <a v-if="link.href" class="key" :href="link.href" :title="link.note || undefined"
            >{{ link.label }}<span class="spoken"> of {{ gear.name }}</span></a
          >
          <button
            v-else
            class="key"
            type="button"
            :title="link.note || undefined"
            @click="link.press?.()"
          >
            {{ link.label }}<span class="spoken"> {{ gear.name }}</span>
          </button>
        </template>
        <button
          v-if="gear.stats.length"
          class="gear-info key"
          type="button"
          :aria-expanded="read"
          @click="open"
        >
          Info<span class="spoken"> on {{ gear.name }}</span>
        </button>
      </span>
    </div>
    <input
      v-if="gear.check"
      class="check-key"
      type="checkbox"
      data-meridian-check=""
      :checked="checked"
      :disabled="!gear.check.enabled"
      :aria-label="'Select ' + gear.name"
      @change="toggle"
    />
  </li>
</template>
