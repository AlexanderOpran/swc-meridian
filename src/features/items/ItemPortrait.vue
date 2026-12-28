<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import type { ItemsController } from '../../integration/items'
import type { Item } from './model'

const props = defineProps<{
  item: Pick<Item, 'key' | 'name'>
  paint: ItemsController['paint']
  thumbnail?: boolean
}>()
const canvas = ref<HTMLCanvasElement>()
watchEffect(
  (cleanup) => {
    if (canvas.value) cleanup(props.paint(canvas.value, props.item.key, props.thumbnail))
  },
  { flush: 'post' },
)
</script>

<template>
  <canvas
    ref="canvas"
    :aria-hidden="thumbnail || undefined"
    :role="thumbnail ? undefined : 'img'"
    :aria-label="thumbnail ? undefined : item.name"
  ></canvas>
</template>
