<script setup lang="ts">
import { icons, type IconName } from '../../../ui/icons'
import { marks, type MarkName } from './marks'

withDefaults(defineProps<{ name: MarkName | IconName; size?: number }>(), { size: 18 })
const paths: Readonly<Record<string, string>> = { ...icons, ...marks }
</script>

<template>
  <svg
    class="mark"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
