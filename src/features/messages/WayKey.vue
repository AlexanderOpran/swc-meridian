<script setup lang="ts">
import type { PageLink } from '../../adapters/page-nav'

defineProps<{ way: PageLink }>()
</script>

<template>
  <a v-if="way.href" class="way" :href="way.href" :title="way.note || undefined"
    ><slot></slot>{{ way.label }}</a
  >
  <button v-else class="way" type="button" :title="way.note || undefined" @click="way.press?.()">
    <slot></slot>{{ way.label }}
  </button>
</template>
