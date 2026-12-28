<script setup lang="ts">
import { computed } from 'vue'
import { brand } from '../../brand'
import CrestMark from '../../ui/CrestMark.vue'
import { railLinks, type Destination } from './directory'
import StationMark from './StationMark.vue'

const props = defineProps<{
  links: Destination[]
  menuFirst: boolean
  tools: boolean
  opening: boolean
}>()
defineEmits<{ menu: []; log: [event: MouseEvent] }>()
const sets = computed(() => railLinks(props.links))
</script>

<template>
  <nav class="stations hull" aria-label="Quick access">
    <span class="emblem" role="img" :aria-label="brand.name"><CrestMark :size="34" /></span>
    <div class="destinations">
      <div v-for="(set, index) in sets" :key="index" class="station-set">
        <a
          v-for="link in set"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
        >
          <StationMark :label="link.label" />
          <span>{{ link.label }}</span>
        </a>
      </div>
    </div>
    <!-- The game's whole menu comes after the short list, and Meridian's own tool after that. -->
    <button
      type="button"
      class="game-menu"
      aria-label="Game menu"
      :aria-expanded="menuFirst"
      @click="$emit('menu')"
    >
      <StationMark label="Menu" />
      <span>Menu</span>
    </button>
    <button
      v-if="tools"
      type="button"
      class="flight-log"
      aria-label="Captain’s Log"
      :aria-busy="opening"
      @click="$emit('log', $event)"
    >
      <StationMark label="Log" />
      <span>{{ opening ? 'Opening…' : 'Log' }}</span>
    </button>
  </nav>
</template>
