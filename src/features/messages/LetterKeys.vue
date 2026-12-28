<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import WayKey from './WayKey.vue'
import type { Letter } from './model'

defineProps<{ letter: Letter }>()
const emit = defineEmits<{ remove: [] }>()
</script>

<template>
  <div class="letter-keys" role="group" aria-label="This message">
    <WayKey v-if="letter.reply" class="primary" :way="letter.reply"
      ><UiIcon name="edit" :size="16"
    /></WayKey>
    <WayKey v-for="way in letter.ways" :key="way.label" class="secondary" :way="way" />
    <!-- The second click of a double click would reach the next letter. -->
    <button
      v-if="letter.remove"
      class="key danger"
      type="button"
      :disabled="!letter.remove.enabled"
      @click="$event.detail > 1 || emit('remove')"
    >
      <UiIcon name="delete" :size="16" />{{ letter.remove.label }}
    </button>
  </div>
</template>
