<script lang="ts">
import sprites from './assets/fleet.png'

// Decode the local sprite sheet once, even when every row mounts in the same tick.
let fleetAtlas: Promise<HTMLImageElement> | undefined

async function decodeAtlas() {
  const image = new Image()
  image.src = sprites
  await image.decode()
  return image
}
</script>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

const props = defineProps<{ index: number }>()
const canvas = ref<HTMLCanvasElement>()

onMounted(async () => {
  const atlas = await (fleetAtlas ??= decodeAtlas())
  const x = props.index % 2 === 0 ? 0 : 630
  const y = Math.floor(props.index / 2) * 400
  const surface = canvas.value
  if (!surface) return
  const context = surface.getContext('2d')
  if (!context) return
  context.drawImage(atlas, x, y, 630, 400, 0, 0, 630, 400)
  surface.setAttribute('data-art-ready', 'true')
  surface.dispatchEvent(new Event('load'))
})
</script>

<template>
  <canvas ref="canvas" width="630" height="400" aria-hidden="true"></canvas>
</template>
