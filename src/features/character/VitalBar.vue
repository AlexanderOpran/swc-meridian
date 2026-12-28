<script setup lang="ts">
import { share, type Load } from '../screens/load'

defineProps<{ label: string; load: Load; words: string; progress?: boolean }>()
</script>

<template>
  <!-- Health stays in a known range. Experience moves toward a goal. -->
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
