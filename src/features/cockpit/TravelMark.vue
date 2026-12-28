<script setup lang="ts">
import { computed } from 'vue'

/** How far from the ground a kind of travel ends: a dot above, inside or below the air. */
const props = defineProps<{ kind: string }>()
const height = computed(
  () => ({ space: 4, atmosphere: 13.2, ground: 19.4 })[props.kind.toLowerCase()],
)
</script>

<template>
  <svg
    class="travel-mark"
    viewBox="0 0 30 24"
    width="30"
    height="24"
    focusable="false"
    aria-hidden="true"
  >
    <path class="travel-air" d="M2 14.500Q15 3 28 14.500" />
    <path class="travel-land" d="M2 23Q15 15.500 28 23" />
    <path
      v-if="height"
      class="travel-end"
      :d="`M15 ${height - 3.4}l3.400 3.400-3.400 3.400-3.400-3.400z`"
    />
  </svg>
</template>
