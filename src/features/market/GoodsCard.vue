<script setup lang="ts">
import FoundText from '../../ui/FoundText.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { figure, type Goods } from './model'

defineProps<{ goods: Goods; query: string }>()
</script>

<template>
  <li class="good">
    <button
      v-if="goods.enlarge"
      class="good-art"
      type="button"
      :disabled="!goods.enlarge.enabled"
      :title="'Large picture of ' + goods.name"
      :aria-label="'Large picture of ' + goods.name"
      @click="goods.enlarge.press()"
    >
      <ArtCanvas :paint="goods.paint" /><span class="good-lens"
        ><UiIcon name="search" :size="16"
      /></span>
    </button>
    <span v-else class="good-art"><ArtCanvas :paint="goods.paint" /></span>
    <a class="offers" :href="goods.href"
      ><span class="good-name"><FoundText :text="goods.name" :query="query" /></span
      ><span class="spoken">, </span
      ><span class="good-count"><b>{{ figure(goods.listed) }}</b> listed</span
      ><UiIcon class="good-go" name="right" :size="17"
    /></a>
    <a
      v-if="goods.kind"
      class="good-kind"
      :href="goods.rules"
      target="_blank"
      rel="noopener"
      :title="'Rules on ' + goods.name"
      :aria-label="`${goods.kind}, rules on ${goods.name}`"
      ><FoundText :text="goods.kind" :query="query"
    /></a>
    <p v-for="line in goods.rest" :key="line" class="good-rest">{{ line }}</p>
  </li>
</template>
