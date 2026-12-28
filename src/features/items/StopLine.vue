<script setup lang="ts">
import type { Stop } from './model'

/** One line of an item's location. The name links to the same page as in the game. */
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
    <!-- The space is explicit, so the preview and the pinned reading break the line at the
         same point. -->
    <template v-if="stop.note">{{ ' ' }}<small>{{ stop.note }}</small></template>
  </span>
</template>
