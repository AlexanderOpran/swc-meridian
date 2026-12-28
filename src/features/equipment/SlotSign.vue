<script setup lang="ts">
import type { Ghost } from './ghosts'

/** The picture of an empty place. The mask cuts real gaps, so it fits every ground. */
defineProps<{ ghost: Ghost; code: number }>()

const single = [''] as const
const pair = ['translate(10 -2) scale(.8)', 'translate(-1 11) scale(.8)'] as const
</script>

<template>
  <svg class="slot-sign" viewBox="0 0 48 48" aria-hidden="true">
    <mask :id="'gaps-' + code">
      <path fill="#fff" d="M0 0H48V48H0z" />
      <path :d="ghost.cut" />
    </mask>
    <g
      v-for="(move, index) in ghost.pair ? pair : single"
      :key="move"
      :transform="move || undefined"
      :class="{ behind: ghost.pair && !index }"
    >
      <g :transform="ghost.turn ? `rotate(${ghost.turn} 24 24)` : undefined">
        <path :d="ghost.solid" :mask="`url(#gaps-${code})`" />
        <path v-if="ghost.top" fill-rule="evenodd" :d="ghost.top" />
      </g>
    </g>
  </svg>
</template>
