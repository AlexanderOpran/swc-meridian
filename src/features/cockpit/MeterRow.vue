<script setup lang="ts">
import { computed } from 'vue'
import type { Meter } from '../../adapters/swc'
import { toneOf } from '../location/model'
import { figure } from './model'

const props = defineProps<{
  label: string
  meter: Meter
  /** The amount that is left, such as “18 T”. */
  left?: string
  /** Colors the health of the ship. Leave it off for loads, where low is fine. */
  guard?: boolean
}>()
const tone = computed(() => {
  if (!props.guard) return ''
  const { percent } = props.meter
  // A shield recharges, so only a lost one is marked.
  if (/shield/iu.test(props.label)) return percent > 0 ? 'charge' : 'hurt'
  return toneOf('Hull', percent)
})
const words = computed(() => figure(props.meter.text))
</script>

<template>
  <div class="gauge" :class="tone">
    <span class="gauge-name">{{ label }}</span>
    <span class="gauge-value" aria-hidden="true"
      ><b class="gauge-now">{{ words.now }}</b
      ><template v-if="words.max"> / {{ words.max }}</template></span
    >
    <span
      class="gauge-bar"
      role="meter"
      :aria-label="label"
      aria-valuemin="0"
      :aria-valuemax="meter.max"
      :aria-valuenow="Math.min(meter.value, meter.max)"
      :aria-valuetext="meter.text"
      ><span class="gauge-fill" :style="{ inlineSize: meter.percent + '%' }"></span
    ></span>
    <span v-if="left" class="gauge-left"><b>{{ left }}</b> left</span>
  </div>
</template>
