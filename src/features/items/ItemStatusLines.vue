<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { readGauge } from './gauge'
import type { ItemStatus } from './model'

const props = defineProps<{
  lines: readonly ItemStatus[]
  /** All status lines of the item, when `lines` holds only some of them. */
  all?: readonly ItemStatus[]
}>()
const readings = computed(() =>
  props.lines.map((line) => ({ line, gauge: readGauge(line, props.all ?? props.lines) })),
)
</script>

<template>
  <span
    v-for="({ line, gauge }, index) in readings"
    :key="line.text + index"
    class="status-line"
    :class="{ warning: line.warning, measured: gauge, low: gauge?.low }"
  >
    <UiIcon v-if="line.warning" name="warning" :size="16" />{{ line.text }}
    <span
      v-if="gauge"
      class="gauge"
      aria-hidden="true"
      :style="{ '--m-level': gauge.percent + '%' }"
    ></span>
  </span>
</template>
