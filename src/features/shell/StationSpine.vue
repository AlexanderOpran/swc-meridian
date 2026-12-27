<script setup lang="ts">
import { computed } from 'vue'
import crest from '../../assets/mark.svg?inline'
import { brand } from '../../brand'
import type { Destination } from './directory'
import StationMark from './StationMark.vue'

const props = defineProps<{
  links: Destination[]
  menuFirst: boolean
  tools: boolean
  opening: boolean
}>()
defineEmits<{ menu: []; log: [event: MouseEvent] }>()
const rows = computed(() => {
  const personal = ['Items', 'Ships', 'Vehicles', 'Droids']
  const active = props.links.find((link) => link.current)
  if (active?.group === 'Personal inventory' && !personal.includes(active.label)) {
    personal[3] = active.label
  }
  const shortcuts = [['Room Travel', 'Equipment'], personal, ['Character']]
  return shortcuts.map((names) =>
    names.flatMap((name) => props.links.filter((entry) => entry.label === name)),
  )
})
</script>

<template>
  <nav class="stations" aria-label="Quick access">
    <img class="crest" :src="crest" :alt="brand.name" width="36" height="36" />
    <button
      type="button"
      class="game-menu"
      aria-label="Game menu"
      :aria-expanded="menuFirst"
      @click="$emit('menu')"
    >
      <StationMark solid label="Menu" />Menu
    </button>
    <div class="destinations">
      <div v-for="(row, index) in rows" :key="index" class="station-set">
        <a
          v-for="link in row"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
        >
          <StationMark solid :label="link.label" :size="25" />
          <span>{{ link.label }}</span>
        </a>
      </div>
    </div>
    <button
      v-if="tools"
      type="button"
      class="flight-log"
      aria-label="Captain’s Log"
      :aria-busy="opening"
      @click="$emit('log', $event)"
    >
      <StationMark solid label="Log" :size="23" />
      {{ opening ? 'Opening…' : 'Log' }}
    </button>
  </nav>
</template>
