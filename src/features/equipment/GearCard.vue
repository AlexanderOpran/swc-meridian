<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import type { Gear } from './model'

const props = defineProps<{
  gear: Gear
  held: boolean
  /** A container can't be pressed while something else is in hand. See `Gear.container`. */
  shut: boolean
  checked: boolean
  sighted: boolean
  read: boolean
  /** The names of the places that take it. */
  fits: readonly string[]
  /** “5.6 kg over the limit”, or empty. */
  over: string
}>()
const emit = defineEmits<{
  pick: [event: MouseEvent]
  check: []
  read: [key: HTMLElement]
  sight: [gear: Gear | null]
}>()

/** The page's checkbox decides, so this one always shows what that one says. */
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
        <span v-if="gear.worn" class="gear-place"
          ><span>Equipped to {{ gear.worn }}<span class="spoken">, </span></span
          ><!-- The figure shows one body, and this is on another. -->
          <span v-if="gear.seat === null" class="gear-else"
            >On someone else<span class="spoken">, </span></span
          ></span
        >
        <span v-else-if="fits.length" class="gear-place"
          ><small>Fits</small> {{ fits.join(', ') }}<span class="spoken">, </span></span
        >
        <span v-for="line in gear.lines" :key="line" class="gear-line"
          >{{ line }}<span class="spoken">, </span></span
        >
        <span v-if="gear.owner" class="gear-owner"><small>Owner</small> {{ gear.owner }}</span>
      </span>
    </button>
    <div class="gear-foot">
      <span v-if="gear.weight" class="gear-size">{{ gear.weight.text }}</span>
      <span v-if="gear.volume" class="gear-size">{{ gear.volume.text }}</span>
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
