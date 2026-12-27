<script setup lang="ts">
import { useTemplateRef, watchPostEffect } from 'vue'
import { paintPlaceholder } from './placeholder'

const props = defineProps<{ index: number }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

watchPostEffect(() => {
  const surface = canvas.value
  if (!surface) return
  paintPlaceholder(surface, props.index)
  surface.setAttribute('data-art-ready', 'true')
  surface.dispatchEvent(new Event('load'))
})
</script>

<template>
  <canvas ref="canvas" width="630" height="400" aria-hidden="true"></canvas>
</template>
