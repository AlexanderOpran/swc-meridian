<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { arrows } from '../location/glyphs'
import SignGlyph from '../location/SignGlyph.vue'
import { rangeOf, same, words, type Axis, type Spot, type Walk } from './model'

const props = defineProps<{
  walk: Walk
  /** The text in the page's two fields. */
  held: { readonly x: string; readonly y: string }
  /** The square in the fields. Null while they hold no valid square. */
  target: Spot | null
  /** False while the fields still hold the page's start values. */
  chosen: boolean
  here: Spot | null
}>()
const emit = defineEmits<{ set: [axis: 'x' | 'y', value: string]; pick: [spot: Spot] }>()

const axes = computed(() =>
  (['x', 'y'] as const).map((name) => {
    const axis: Axis = props.walk[name]
    const now = props.held[name].trim() ? Number(props.held[name]) : NaN
    return { name, axis, now, low: !(now > axis.min), high: !(now < axis.max) }
  }),
)
const range = computed(() =>
  props.chosen && props.target && props.here ? rangeOf(props.here, props.target) : undefined,
)
/** Go is the main key only for a picked square that the player isn't on. */
const lit = computed(() => props.chosen && props.target && range.value !== 0)
/** The squares on the border straight ahead. From there the player can walk on to the next square. */
const edges = computed(() => {
  const { here, walk } = props
  if (!here) return []
  return [
    { side: 'west' as const, name: 'Left edge', spot: { x: walk.x.min, y: here.y } },
    { side: 'north' as const, name: 'Upper edge', spot: { x: here.x, y: walk.y.min } },
    { side: 'south' as const, name: 'Lower edge', spot: { x: here.x, y: walk.y.max } },
    { side: 'east' as const, name: 'Right edge', spot: { x: walk.x.max, y: here.y } },
  ]
})
function type(name: 'x' | 'y', { currentTarget }: Event) {
  if (currentTarget instanceof HTMLInputElement) emit('set', name, currentTarget.value)
}
</script>

<template>
  <section class="walk-card" aria-label="Walk">
    <header>
      <h2>Walk to</h2>
      <p v-if="!chosen || !target">Choose a square on the map</p>
      <p v-else-if="range === 0">You are here</p>
      <p v-else-if="range !== undefined">Range {{ range }}</p>
    </header>
    <div class="walk-fields" :class="{ unset: !chosen }">
      <div v-for="{ name, axis, now, low, high } in axes" :key="name" class="coordinate">
        <button
          class="key"
          type="button"
          :disabled="low"
          @click="emit('set', name, String(now - 1))"
        >
          <UiIcon name="minus" :size="16" /><span class="spoken"
            >{{ name.toUpperCase() }} one less</span
          >
        </button>
        <label
          ><span>{{ name.toUpperCase() }}</span
          ><input
            type="number"
            step="1"
            autocomplete="off"
            :min="axis.min"
            :max="axis.max"
            :value="held[name]"
            :aria-invalid="target ? undefined : 'true'"
            @input="type(name, $event)"
        /></label>
        <button
          class="key"
          type="button"
          :disabled="high"
          @click="emit('set', name, String(now + 1))"
        >
          <UiIcon name="plus" :size="16" /><span class="spoken"
            >{{ name.toUpperCase() }} one more</span
          >
        </button>
      </div>
      <div v-if="edges.length" class="edges" role="group" aria-label="Edge of this square">
        <span class="edges-name" aria-hidden="true">To the edge</span>
        <button
          v-for="{ side, name, spot } in edges"
          :key="side"
          class="key"
          type="button"
          :disabled="same(here, spot)"
          :aria-label="`${name}, ${words(spot)}`"
          :aria-pressed="chosen && same(target, spot)"
          :title="`${name}: ${words(spot)}`"
          @click="emit('pick', spot)"
        >
          <SignGlyph :d="arrows[side]" :size="18" />
        </button>
      </div>
      <button
        class="go"
        :class="lit ? 'primary' : chosen ? 'key' : 'key waiting'"
        type="button"
        :disabled="!walk.enabled || !target"
        @click="walk.press()"
      >
        {{ walk.label }}<template v-if="target"> to {{ target.x }}, {{ target.y }}</template>
      </button>
    </div>
  </section>
</template>
