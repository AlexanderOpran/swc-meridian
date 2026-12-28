<script setup lang="ts">
const paths = {
  up: 'm6 15 6-6 6 6',
  minus: 'M5 12h14',
  pause: 'M8.5 5v14 M15.5 5v14',
  play: 'M8 4.8v14.4L19.5 12z',
  stop: 'M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z M8 12h8',
  lamp: 'M12 2.5V7 M5 17a7 7 0 0 1 14 0z M3 17h18 M9 20.5h6',
  /** The dashed outline of a glass, as used for materials that aren't listed. */
  unlisted:
    'M7 7.5V5.5A2.5 2.5 0 0 1 9.5 3 M14.5 3A2.5 2.5 0 0 1 17 5.5v2 M17 11v2.5 M17 17v1.5a2.5 2.5 0 0 1-2.5 2.5 M9.5 21A2.5 2.5 0 0 1 7 18.5V17 M7 13.5V11',
} as const

withDefaults(defineProps<{ name: keyof typeof paths; size?: number }>(), { size: 18 })
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
