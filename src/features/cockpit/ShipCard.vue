<script setup lang="ts">
import ArtCanvas from '../screens/ArtCanvas.vue'
import WayLink from './WayLink.vue'
import type { Ship } from './model'

defineProps<{ ship: Ship }>()
</script>

<template>
  <section class="ship" aria-labelledby="ship">
    <header>
      <ArtCanvas v-if="ship.paint" class="ship-art" :paint="ship.paint" />
      <div>
        <h2 id="ship">{{ ship.name }}</h2>
        <p v-if="ship.type" class="ship-type">{{ ship.type }}</p>
        <p v-if="ship.id" class="ship-id">
          <WayLink :way="ship.id.way">{{ ship.id.value }}</WayLink>
        </p>
      </div>
    </header>
    <dl class="facts">
      <div v-for="line in [...ship.people, ...ship.crowd]" :key="line.label">
        <dt>{{ line.label }}</dt>
        <dd>
          <WayLink :way="line.way">{{ line.value }}</WayLink>
        </dd>
      </div>
    </dl>
  </section>
</template>
