<script setup lang="ts">
import { brand } from '../brand'
import CrestMark from './CrestMark.vue'

defineProps<{ heading?: boolean }>()
</script>

<template>
  <component :is="heading ? 'h1' : 'span'" class="brand">
    <CrestMark /><span class="wordmark">{{ brand.name }}</span><slot />
  </component>
</template>
