<script setup lang="ts">
import { computed } from 'vue'
import { station } from './stations'

const props = withDefaults(defineProps<{ label: string; size?: number }>(), { size: 24 })
const plate = computed(() => station(props.label))
</script>

<template>
  <svg
    v-if="plate"
    class="station"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
    stroke="currentColor"
    fill="none"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <path :d="plate.outline" stroke-width="1.55" fill="currentColor" fill-opacity="0.08" />
    <path class="seam" :d="plate.seam" stroke-width="1.35" pathLength="1" />
    <path class="facet" :d="plate.light" fill="currentColor" fill-rule="evenodd" stroke="none" />
  </svg>
</template>
