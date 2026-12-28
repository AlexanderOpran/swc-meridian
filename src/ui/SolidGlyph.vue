<script setup lang="ts">
import { layers, type Glyph } from './glyph'

withDefaults(defineProps<{ art: Glyph; size?: number }>(), { size: 24 })
</script>

<template>
  <svg
    class="glyph"
    v-bind="{
      'data-meridian-tone': art.tone,
      'data-meridian-flare': art.flare ? '' : undefined,
    }"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill-rule="evenodd"
    focusable="false"
    aria-hidden="true"
  >
    <path v-for="layer in layers" :key="layer" :class="layer" :d="art[layer]" />
  </svg>
</template>
