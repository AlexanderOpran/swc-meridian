<script setup lang="ts">
import SolidGlyph from '../../ui/SolidGlyph.vue'
import { world } from './worlds'

withDefaults(defineProps<{ place: number; size?: number }>(), { size: 24 })
</script>

<template>
  <SolidGlyph class="world" :art="world(place)" :size="size" />
</template>
