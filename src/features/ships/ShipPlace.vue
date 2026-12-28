<script setup lang="ts">
import { computed } from 'vue'
import WorldMark from '../items/WorldMark.vue'
import type { Ship } from './model'

// Where it is, from near to far. The name of the place leads, and every stretch around it keeps the
// coordinates that the page gives.
const props = defineProps<{ ship: Ship; face: number; size?: number }>()
const title = computed(() => props.ship.place.at(-1) ?? '')
/** The heading names one of them already. */
const lead = computed(() => props.ship.spots.find(({ name }) => name && name === title.value))
</script>

<template>
  <div class="where">
    <WorldMark v-if="title" class="where-mark" :place="face" :size="size ?? 34" />
    <p class="where-name">
      <a
        v-if="lead?.map"
        :href="lead.map.href"
        :target="lead.map.apart ? '_blank' : undefined"
        rel="noopener"
        :title="`Show ${title} on the galaxy map`"
        >{{ title }}</a><template v-else>{{ title || 'Place not stated' }}</template>
    </p>
    <dl class="where-spots">
      <div v-for="spot in ship.spots" :key="spot.label + spot.name">
        <dt>{{ spot.label }}</dt>
        <dd v-if="spot !== lead && spot.name">
          <a
            v-if="spot.map"
            :href="spot.map.href"
            :target="spot.map.apart ? '_blank' : undefined"
            rel="noopener"
            :title="`Show ${spot.name} on the galaxy map`"
            >{{ spot.name }}</a><template v-else>{{ spot.name }}</template>
        </dd>
        <dd v-if="spot.at" class="where-at">{{ spot.at }}</dd>
      </div>
    </dl>
  </div>
</template>
