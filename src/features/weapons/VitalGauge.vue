<script setup lang="ts">
import { computed } from 'vue'
import { toneOf } from '../location/model'
import type { Gauge } from './model'

const props = defineProps<{
  gauge: Gauge
  /** The owner's name, for the accessible name. */
  whose: string
  /** Number of members, if the bar shows their sum. */
  count?: number
}>()
const words = computed(
  () => props.gauge.meter.text || `${props.gauge.meter.value} / ${props.gauge.meter.max}`,
)
const tone = computed(() => toneOf(props.gauge.label, props.gauge.meter.percent))
</script>

<template>
  <span
    class="gauge"
    :class="tone"
    role="meter"
    :aria-label="[whose, gauge.label].filter(Boolean).join(', ')"
    aria-valuemin="0"
    :aria-valuemax="gauge.meter.max"
    :aria-valuenow="Math.min(gauge.meter.value, gauge.meter.max)"
    :aria-valuetext="words"
    :style="{ '--full': gauge.meter.percent + '%' }"
  >
    <span class="gauge-name"
      >{{ gauge.label
      }}<small v-if="count && count > 1">{{
        count === 2 ? ' of both' : ` of all ${count}`
      }}</small></span
    >
    <b class="gauge-words">{{ words }}</b>
    <span class="gauge-bar"><i class="gauge-fill"></i></span>
  </span>
</template>
