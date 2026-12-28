<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import type { Ship } from './model'

// A press opens the game's own large picture, if it has one.
defineProps<{ ship: Ship }>()
</script>

<template>
  <button
    class="figure"
    type="button"
    title="Large picture"
    :aria-label="'Large picture of ' + ship.name"
    :disabled="!ship.enlarge"
    @click="ship.enlarge?.()"
  >
    <template v-if="ship.art">
      <span class="figure-haze"><ArtCanvas :paint="ship.art.full" /></span>
      <ArtCanvas class="figure-art" :paint="ship.art.full" />
    </template>
    <UiIcon v-if="ship.enlarge" class="figure-more" name="external" :size="15" />
  </button>
</template>
