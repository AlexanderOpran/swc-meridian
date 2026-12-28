<script setup lang="ts">
import type { Way } from './model'

/** Text from the page, with the page's own link and target when it has one. */
defineProps<{ way: Way | null }>()
</script>

<template>
  <a v-if="way" class="way" :href="way.href" :target="way.target || undefined" rel="noopener"
    ><slot
  /></a>
  <span v-else><slot /></span>
</template>
