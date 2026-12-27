<script setup lang="ts">
import { brand } from '../brand'
import mark from '../assets/mark.svg?inline'

defineProps<{ heading?: boolean }>()
</script>

<template>
  <component :is="heading ? 'h1' : 'span'" class="brand"
    ><img :src="mark" alt="" width="34" height="34" />{{ brand.name }}</component
  >
</template>
