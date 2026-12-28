<script setup lang="ts">
import { computed } from 'vue'
import type { Meter } from '../../adapters/swc'
import { figure } from './model'

const props = defineProps<{
  label: string
  meter: Meter
  /** What the page says about the rest of it. */
  left?: string
  /** A low value is a loss here. A low load is not. */
  guard?: boolean
}>()
const words = computed(() => figure(props.meter.text))
</script>

<template>
  <div class="gauge" :class="{ low: guard && meter.percent < 50 }">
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
