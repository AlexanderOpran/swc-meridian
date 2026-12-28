<script setup lang="ts">
import { computed } from 'vue'
import { share } from '../../screens/load'
import LedgerMark from './LedgerMark.vue'
import type { Gauge } from './model'

// Hull, shields and ionic power each have a shape of their own, so they need no label in a small cell.
const props = defineProps<{
  gauge: Gauge
  /** The text beside it already names the fault. */
  told?: boolean
  /** Draws only the bar. The figures stay readable for assistive technology. */
  bare?: boolean
}>()
const figure = (value: number) => value.toLocaleString('en-US')
const filled = computed(() => share(props.gauge.load.now, props.gauge.load.max) + '%')
const spoken = computed(() => {
  const { name, load, alarm } = props.gauge
  return `${name} ${alarm ? alarm + ', ' : ''}${figure(load.now)} of ${figure(load.max)}. `
})
</script>

<template>
  <span class="gauge" :class="{ alarm: gauge.alarm, full: gauge.load.now >= gauge.load.max }">
    <span v-if="bare" class="spoken">{{ spoken }}</span>
    <span v-else-if="gauge.load.max > 0" class="gauge-words"
      ><LedgerMark v-if="gauge.alarm && !told" name="warning" :size="14" /><b>{{
        figure(gauge.load.now)
      }}</b>{{ ' ' }}<span>of</span> <span class="gauge-max">{{ figure(gauge.load.max) }}</span
      ><span v-if="gauge.alarm && !told" class="spoken">, {{ gauge.alarm }}</span></span
    >
    <span v-else class="gauge-words">None</span>
    <span
      v-if="gauge.load.max > 0"
      class="gauge-bar"
      :class="gauge.form"
      :style="{ '--filled': filled }"
      aria-hidden="true"
    >
      <svg v-if="gauge.form === 'field'" viewBox="0 0 100 10" preserveAspectRatio="none">
        <path class="gauge-rest" d="M1 9Q50-5.500 99 9" />
        <path class="gauge-fill" d="M1 9Q50-5.500 99 9" />
      </svg>
      <span v-else class="gauge-fill"></span>
    </span>
  </span>
</template>
