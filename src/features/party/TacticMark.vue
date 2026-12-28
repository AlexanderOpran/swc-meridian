<script setup lang="ts">
import { computed } from 'vue'

/** Draws many targets or one. A tactic with an unknown id gets no drawing. */
const props = defineProps<{ id: string }>()
const drawings: Readonly<Record<string, string>> = {
  spread:
    'M4 12h4 M8 12 19 5m-4.5.2L19 5l-1.6 4.1 M8 12h12m-3-3 3 3-3 3 M8 12l11 7m-1.6-4.1L19 19l-4.5-.2',
  focus: 'M3 5l9 5.6 M3 12h9 M3 19l9-5.4 M21 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
}
const path = computed(() => drawings[props.id])
</script>

<template>
  <svg
    v-if="path"
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>
