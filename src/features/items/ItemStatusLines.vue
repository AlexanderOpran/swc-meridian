<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import type { ItemStatus } from './model'

defineProps<{ lines: readonly ItemStatus[] }>()
</script>

<template>
  <span
    v-for="(line, index) in lines"
    :key="line.text + index"
    class="status-line"
    :class="{ warning: line.warning }"
  >
    <UiIcon v-if="line.warning" name="warning" :size="16" />{{ line.text }}
  </span>
</template>
