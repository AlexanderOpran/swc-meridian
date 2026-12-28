<script setup lang="ts">
import { computed } from 'vue'
import type { Painter } from '../../integration/paint'
import ArtCanvas from '../screens/ArtCanvas.vue'

const props = defineProps<{ name: string; face: Painter | null }>()
const initials = computed(() => {
  const names = props.name.split(/\s+/u).filter((part) => /^\p{L}/u.test(part))
  const ends = names.length > 1 ? [names[0], names.at(-1)] : names
  return ends.map((part) => Array.from(part ?? '')[0]?.toUpperCase()).join('')
})
</script>

<template>
  <span class="face" aria-hidden="true"
    ><span class="face-name">{{ initials }}</span><ArtCanvas v-if="face" :paint="face"
  /></span>
</template>
