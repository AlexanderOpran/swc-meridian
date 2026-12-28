<script setup lang="ts">
import StationMark from '../shell/StationMark.vue'

/** What a list shows without entries: free slots, the game's own words and a way on in the slot. */
defineProps<{ mark: string; lines: readonly string[] }>()
</script>

<template>
  <div class="empty-view">
    <span class="free-slots"><StationMark :label="mark" :size="34" /></span>
    <p v-for="(line, index) in lines" :key="line" :class="{ lead: !index }">{{ line }}</p>
    <slot></slot>
  </div>
</template>
