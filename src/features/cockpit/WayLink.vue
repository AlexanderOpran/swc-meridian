<script setup lang="ts">
import type { Way } from './model'

/** Words of the page. They keep the page's own link, and the window that it opens. */
defineProps<{ way: Way | null }>()
</script>

<template>
  <a v-if="way" class="way" :href="way.href" :target="way.target || undefined" rel="noopener"
    ><slot
  /></a>
  <span v-else><slot /></span>
</template>
