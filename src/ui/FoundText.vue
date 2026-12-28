<script setup lang="ts">
import { computed } from 'vue'
import { pieces } from './found'

/** A text with the words of the search marked. */
const props = defineProps<{ text: string; query: string }>()
const parts = computed(() => pieces(props.text, props.query))
</script>

<template>
  <component :is="part.hit ? 'mark' : 'span'" v-for="(part, index) in parts" :key="index">{{
    part.text
  }}</component>
</template>
