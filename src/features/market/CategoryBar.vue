<script setup lang="ts">
import StationMark from '../shell/StationMark.vue'
import { figure, markOf, type Category } from './model'

defineProps<{ categories: readonly Category[]; current: string }>()
</script>

<template>
  <!-- Every list of the market with its total. The one that is open stays pressed in. -->
  <nav class="halls" aria-label="Market lists">
    <a
      v-for="category in categories"
      :key="category.name"
      class="key hall"
      :class="{ none: category.listed === 0 }"
      :href="category.href"
      :aria-current="category.name === current ? 'page' : undefined"
    >
      <StationMark
        :class="{ lit: category.name === current }"
        :label="markOf(category.name)"
        :size="30"
      />
      <span class="hall-name">{{ category.name }}</span>
      <span v-if="category.listed !== null" class="hall-count"
        ><span class="spoken">, </span>{{ figure(category.listed)
        }}<span class="spoken"> listed</span></span
      >
    </a>
  </nav>
</template>
