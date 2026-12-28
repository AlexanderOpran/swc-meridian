<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { rangeOf, type Axis, type Spot, type Walk } from './model'

const props = defineProps<{
  walk: Walk
  /** What the two fields hold now. */
  held: { readonly x: string; readonly y: string }
  goal: Spot | null
  here: Spot | null
}>()
const emit = defineEmits<{ set: [axis: 'x' | 'y', value: string] }>()

const axes = computed(() =>
  (['x', 'y'] as const).map((name) => {
    const axis: Axis = props.walk[name]
    const now = props.held[name].trim() ? Number(props.held[name]) : NaN
    return { name, axis, now, low: !(now > axis.min), high: !(now < axis.max) }
  }),
)
const range = computed(() =>
  props.goal && props.here ? rangeOf(props.here, props.goal) : undefined,
)
function type(name: 'x' | 'y', { currentTarget }: Event) {
  if (currentTarget instanceof HTMLInputElement) emit('set', name, currentTarget.value)
}
</script>

<template>
  <section class="walk-card" aria-label="Walk">
    <header>
      <h2>Walk to</h2>
      <p v-if="range === undefined">Choose a square on the map</p>
      <p v-else-if="range === 0">You are here</p>
      <p v-else>Range {{ range }}</p>
    </header>
    <div class="walk-fields">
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
            :aria-invalid="goal ? undefined : 'true'"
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
      <button
        class="primary go"
        type="button"
        :disabled="!walk.enabled || !goal"
        @click="walk.press()"
      >
        {{ walk.label }}<template v-if="goal"> to {{ goal.x }}, {{ goal.y }}</template>
      </button>
    </div>
  </section>
</template>
