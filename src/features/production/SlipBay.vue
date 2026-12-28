<script setup lang="ts">
import { computed } from 'vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import type { Flow, Project } from './model'

const props = defineProps<{ front: Project | null; flow: Flow }>()
/** The gantry stands where the page says the work is. Without a figure it waits at the top. */
const share = computed(() => props.front?.share ?? null)
const lacing = Array.from(
  { length: 12 },
  (_, index) => `L${10 + index * 20} 4L${20 + index * 20} 18`,
)
</script>

<template>
  <div
    class="bay"
    :class="[flow, { parked: share === null }]"
    :style="{ '--share': (share ?? 0) / 100 }"
  >
    <span class="bay-light"></span>
    <div class="cradle">
      <template v-if="front">
        <ArtCanvas class="plan" :paint="front.paint" />
        <ArtCanvas v-if="share" class="built" :paint="front.paint" />
      </template>
      <span class="keel"></span>
    </div>
    <div class="gantry">
      <svg viewBox="0 0 240 22" preserveAspectRatio="none" focusable="false" aria-hidden="true">
        <path :d="'M0 4H240M0 18H240M0 18' + lacing.join('')" />
      </svg>
      <span class="trolley"></span>
      <b
        v-if="share !== null"
        class="gantry-share"
        role="progressbar"
        :aria-label="front?.name"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="share"
        >{{ share }}%</b
      >
    </div>
  </div>
</template>
