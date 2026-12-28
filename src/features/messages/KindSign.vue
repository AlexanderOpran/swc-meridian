<script setup lang="ts">
import { computed } from 'vue'
import type { Painter } from '../../integration/paint'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { signOf } from './kinds'

/** `icon` is the picture of the game, used for a category without a sign. */
const props = defineProps<{ kind: string; icon: Painter | null }>()
const sign = computed(() => signOf(props.kind))
</script>

<template>
  <svg
    v-if="sign"
    class="kind-sign"
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="currentColor"
    fill-rule="evenodd"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="sign" />
  </svg>
  <ArtCanvas v-else-if="icon" class="kind-sign" :paint="icon" />
</template>
