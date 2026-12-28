<script setup lang="ts">
import { share, type Load } from '../screens/load'

defineProps<{
  label: string
  load: Load
  words: string
  /** The bar leads toward a goal, such as the next level. Without it the bar is a meter. */
  progress?: boolean
}>()
</script>

<template>
  <span
    class="bar"
    :class="{ progress }"
    :role="progress ? 'progressbar' : 'meter'"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="load.max"
    :aria-valuenow="Math.min(Math.max(load.now, 0), load.max)"
    :aria-valuetext="words"
    ><span class="bar-fill" :style="{ inlineSize: share(load.now, load.max) + '%' }"></span
  ></span>
</template>
