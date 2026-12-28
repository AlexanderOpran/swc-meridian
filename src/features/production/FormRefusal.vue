<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'

/** The page's own words are already read out by the screen, so only new ones speak up. */
defineProps<{ refusal: { readonly text: string; readonly own: boolean } | null }>()
</script>

<template>
  <p
    v-if="refusal"
    class="refusal"
    :role="refusal.own ? 'alert' : undefined"
    :aria-hidden="!refusal.own"
  >
    <UiIcon name="warning" :size="16" />{{ refusal.text }}
  </p>
</template>
