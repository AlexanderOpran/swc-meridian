<script setup lang="ts">
import { computed } from 'vue'
import CoursePin from '../screens/CoursePin.vue'
import CraftMark from './CraftMark.vue'
import WayLink from './WayLink.vue'
import { bare, type Spot } from './model'

// Shows the order of the places, from the sector to the ship and its destination. The gaps between
// them are no distances.
const props = defineProps<{ spots: readonly Spot[]; destination: string }>()
const goal = computed(() => bare(props.destination))
</script>

<template>
  <ol class="line" aria-label="Location">
    <li
      v-for="(spot, index) in spots"
      :key="spot.label"
      class="stop"
      :class="{ craft: index === spots.length - 1 }"
    >
      <span class="stop-mark" aria-hidden="true"
        ><CraftMark v-if="index === spots.length - 1"
      /></span>
      <span class="stop-label">{{ spot.label }}</span>
      <WayLink v-if="spot.name" class="stop-name" :way="spot.way">{{ spot.name }}</WayLink>
      <span v-if="spot.at" :class="spot.name ? 'stop-at' : 'stop-name'">{{ spot.at }}</span>
    </li>
    <li v-if="goal" class="stop goal">
      <span class="stop-mark" aria-hidden="true"><CoursePin set :size="26" /></span>
      <span class="stop-label">Destination</span>
      <span class="stop-name">{{ goal }}</span>
    </li>
  </ol>
</template>
