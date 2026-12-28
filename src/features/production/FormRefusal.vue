<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'

/**
 * The screen already announces the page's own answer, so only Meridian's own messages are an alert.
 */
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
