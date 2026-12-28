<script setup lang="ts">
import { computed } from 'vue'
import type { Gauge } from './model'

const props = defineProps<{
  gauge: Gauge
  /** Whose it is, for those who hear it. */
  whose: string
  /** Set where one bar stands for several, because its figures are a sum then. */
  count?: number
}>()
const words = computed(
  () => props.gauge.meter.text || `${props.gauge.meter.value} / ${props.gauge.meter.max}`,
)
/** An empty shield is no wound. */
const level = computed(() => {
  const { percent } = props.gauge.meter
  if (!/^(?:hp|hull)?$/iu.test(props.gauge.label)) return ''
  return percent <= 25 ? 'grave' : percent <= 60 ? 'hurt' : ''
})
</script>

<template>
  <!-- The page fades its own bar from green to red. So does this one, in the colors of the theme.
       What is lost is hatched, so a wound is seen before a number is read. -->
  <span
    class="gauge"
    :class="level"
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
