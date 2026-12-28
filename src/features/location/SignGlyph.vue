<script setup lang="ts">
withDefaults(defineProps<{ d: string; size?: number }>(), { size: 18 })
</script>

<template>
  <svg
    class="sign-glyph"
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
    <path :d="d" />
  </svg>
</template>
