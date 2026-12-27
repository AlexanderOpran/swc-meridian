<script setup lang="ts">
import { computed } from 'vue'
import { station } from './stations'
import { eclipseGlyph, stationColor } from './eclipse-glyphs'

const props = withDefaults(defineProps<{ label: string; size?: number; solid?: boolean }>(), {
  size: 24,
})
const plate = computed(() => station(props.label))
const glyph = computed(() => (props.solid ? eclipseGlyph(props.label) : undefined))
</script>

<template>
  <svg
    v-if="glyph || plate"
    class="station"
    :class="{ solid: !!glyph }"
    :data-meridian-tone="stationColor(label)"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
    stroke="currentColor"
    fill="none"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <template v-if="glyph">
      <path :d="glyph.body" stroke="none" fill="currentColor" fill-rule="evenodd" />
      <path :d="glyph.cut" class="cut" stroke-width="1.35" />
      <path :d="glyph.light" class="facet" fill-rule="evenodd" stroke="none" />
    </template>
    <template v-else-if="plate">
      <path :d="plate.outline" stroke-width="1.55" fill="currentColor" fill-opacity="0.08" />
      <path class="seam" :d="plate.seam" stroke-width="1.35" pathLength="1" />
      <path class="facet" :d="plate.light" fill="currentColor" fill-rule="evenodd" stroke="none" />
    </template>
  </svg>
</template>
