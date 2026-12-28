<script setup lang="ts">
import { ref, watchEffect } from 'vue'

const props = defineProps<{ paint: (canvas: HTMLCanvasElement) => () => void }>()
const canvas = ref<HTMLCanvasElement>()
watchEffect(
  (cleanup) => {
    if (canvas.value) cleanup(props.paint(canvas.value))
  },
  { flush: 'post' },
)
</script>

<template>
  <canvas ref="canvas" class="art" aria-hidden="true"></canvas>
</template>
