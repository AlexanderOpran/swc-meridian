<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { figure, pieces, type Goods } from './model'

const props = defineProps<{ goods: Goods; query: string }>()
const name = computed(() => pieces(props.goods.name, props.query))
const kind = computed(() => pieces(props.goods.kind, props.query))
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
      ><span class="good-name"
        ><component :is="piece.hit ? 'mark' : 'span'" v-for="(piece, index) in name" :key="index">{{
          piece.text
        }}</component></span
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
      ><component :is="piece.hit ? 'mark' : 'span'" v-for="(piece, index) in kind" :key="index">{{
        piece.text
      }}</component></a
    >
    <p v-for="line in goods.rest" :key="line" class="good-rest">{{ line }}</p>
  </li>
</template>
