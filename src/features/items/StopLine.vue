<script setup lang="ts">
import type { Stop } from './model'

/** One line of where an item is. The name leads to the page that the game's own link leads to. */
defineProps<{ stop: Stop; still?: boolean }>()
</script>

<template>
  <span class="stop-line">
    <a
      v-if="stop.href && !still && stop.name"
      :href="stop.href"
      :target="stop.fresh ? '_blank' : undefined"
      :rel="stop.fresh ? 'noopener' : undefined"
      >{{ stop.name }}</a
    >
    <template v-else>{{ stop.name }}</template>
    <!-- One space in both forms, so a pinned reading breaks its lines where the preview did. -->
    <template v-if="stop.note">{{ ' ' }}<small>{{ stop.note }}</small></template>
  </span>
</template>
