<script setup lang="ts">
import { computed } from 'vue'
import type { Gauge } from './model'

const props = defineProps<{ gauge: Gauge }>()
const words = computed(
  () => props.gauge.meter.text || `${props.gauge.meter.value} / ${props.gauge.meter.max}`,
)
</script>

<template>
  <!-- The page fades its own bar from green to red. So does this one, in the colors of the theme. -->
  <span
    class="gauge"
    role="meter"
    :aria-label="gauge.label || 'Bar'"
    aria-valuemin="0"
    :aria-valuemax="gauge.meter.max"
    :aria-valuenow="Math.min(gauge.meter.value, gauge.meter.max)"
    :aria-valuetext="words"
    :style="{ '--full': gauge.meter.percent + '%' }"
  >
    <span class="gauge-name">{{ gauge.label }}</span>
    <b class="gauge-words">{{ words }}</b>
    <span class="gauge-bar"><i class="gauge-fill"></i></span>
  </span>
</template>
