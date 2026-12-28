<script setup lang="ts">
import ArtCanvas from '../screens/ArtCanvas.vue'
import WayLink from './WayLink.vue'
import type { Card } from './model'

defineProps<{ card: Card }>()
</script>

<template>
  <section class="arms" aria-labelledby="arms">
    <h2 id="arms">
      <WayLink :way="card.way">{{ card.title }}</WayLink>
    </h2>
    <ul v-if="card.weapons.length">
      <li v-for="weapon in card.weapons" :key="weapon.name">
        <p class="weapon">
          <ArtCanvas v-if="weapon.paint" class="weapon-art" :paint="weapon.paint" /><b>{{
            weapon.name
          }}</b
          ><span class="weapon-count"
            ><span aria-hidden="true">×</span><span class="spoken">, </span>{{ weapon.count }}</span
          >
        </p>
        <dl v-if="weapon.facts.length">
          <div v-for="fact in weapon.facts" :key="fact.label">
            <dt>{{ fact.label }}</dt>
            <dd>{{ fact.value }}</dd>
          </div>
        </dl>
      </li>
    </ul>
    <dl v-if="card.rows.length" class="facts">
      <div v-for="row in card.rows" :key="row.label + row.text">
        <dt v-if="row.label">{{ row.label }}</dt>
        <dd>{{ row.text || row.meters.map(({ text }) => text).join(', ') }}</dd>
      </div>
    </dl>
  </section>
</template>
