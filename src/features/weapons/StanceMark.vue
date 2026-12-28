<script setup lang="ts">
import type { Stance } from './model'

defineProps<{ stance: Stance; size?: number }>()

/** The shape says what the color says: a foe is a diamond, a friend round, a neutral square. */
const shapes: Readonly<Record<Stance, string>> = {
  enemy: 'M8 .8 15.2 8 8 15.2.8 8z',
  friend: 'M8 1.4a6.6 6.6 0 0 1 0 13.2A6.6 6.6 0 0 1 8 1.4z',
  neutral: 'M2.2 2.2h11.6v11.6H2.2z',
  other: 'M8 1.6 15 14.2H1z',
}
</script>

<template>
  <svg
    class="stance-mark"
    :class="stance"
    :width="size ?? 14"
    :height="size ?? 14"
    viewBox="0 0 16 16"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="shapes[stance]" />
  </svg>
</template>
