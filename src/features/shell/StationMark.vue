<script setup lang="ts">
import { computed } from 'vue'
import SolidGlyph from '../../ui/SolidGlyph.vue'
import { station } from './stations'

const props = withDefaults(defineProps<{ label: string; size?: number }>(), { size: 24 })
const art = computed(() => station(props.label) ?? station('Page'))
</script>

<template>
  <SolidGlyph v-if="art" class="station" :art="art" :size="size" />
</template>
