<script setup lang="ts">
import { seats } from './model'

// The figure in miniature. A lit dot sits where the thing would go.
defineProps<{ fits: readonly number[]; size?: number }>()
</script>

<template>
  <svg
    class="fit-map"
    :width="size ?? 26"
    :height="size ?? 26"
    viewBox="0 0 26 26"
    focusable="false"
    aria-hidden="true"
  >
    <circle
      v-for="seat in seats"
      :key="seat.code"
      :class="{ lit: fits.includes(seat.code) }"
      :r="fits.includes(seat.code) ? 2.6 : 1.3"
      :cx="3.5 + seat.x * 6.4"
      :cy="3.5 + seat.y * 6.4"
    />
  </svg>
</template>
