<script setup lang="ts">
import { computed, provide } from 'vue'
import type { ScreenController } from '../../integration/screens'
import UiIcon from '../../ui/UiIcon.vue'
import { figureKey } from '../equipment/model'
import PageNav from './PageNav.vue'

const props = defineProps<{ screen: ScreenController }>()
provide(figureKey, props.screen.figure)
const model = computed(() => props.screen.model.value)
const original = computed(() => props.screen.original.value)
</script>

<template>
  <section class="screen" :aria-label="model.title">
    <header class="screen-head">
      <h1>{{ model.title }}</h1>
      <p v-if="model.place.length" class="screen-place">
        <UiIcon name="bearing" :size="15" />
        <span v-for="(name, index) in model.place" :key="index">{{ name }}</span>
      </p>
      <PageNav v-if="model.nav?.length && !original" :menus="model.nav" />
      <button
        class="original"
        :class="original ? 'key' : 'quiet'"
        type="button"
        :aria-pressed="original"
        @click="screen.showOriginal(!original)"
      >
        <UiIcon name="external" :size="15" />Original page
      </button>
    </header>
    <p class="spoken" role="status">{{ original ? '' : model.notice?.text }}</p>
    <component :is="screen.view" v-if="!original" :model="model" />
  </section>
</template>
