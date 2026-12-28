<script setup lang="ts">
import { computed } from 'vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { damageOf, readouts, restOf } from '../weapons/model'
import ReadoutRow from '../weapons/ReadoutRow.vue'
import WayLink from './WayLink.vue'
import type { Card } from './model'

const props = defineProps<{ card: Card }>()
const arms = computed(() => {
  const measure = readouts(props.card.weapons)
  return props.card.weapons.map((weapon) => ({
    ...weapon,
    readouts: measure(weapon),
    notes: [
      damageOf(weapon),
      ...restOf(weapon).map(({ label, value }) => `${label}: ${value}`),
    ].filter(Boolean),
  }))
})
const heads = computed(() => arms.value[0]?.readouts.map(({ label }) => label) ?? [])
</script>

<template>
  <section class="arms" aria-labelledby="arms" :style="{ '--instruments': heads.length }">
    <header>
      <h2 id="arms">
        <WayLink :way="card.way">{{ card.title }}</WayLink>
      </h2>
      <span v-if="heads.length" class="readouts arms-heads" aria-hidden="true"
        ><span v-for="head in heads" :key="head">{{ head }}</span></span
      >
    </header>
    <!-- A bar compares. With one weapon there is nothing to compare it with. -->
    <ul v-if="arms.length" :class="{ sole: arms.length === 1 }">
      <li v-for="weapon in arms" :key="weapon.name" class="weapon">
        <span class="weapon-art"><ArtCanvas v-if="weapon.paint" :paint="weapon.paint" /></span>
        <div>
          <h3>
            {{ weapon.name
            }}<span class="weapon-count"
              ><span aria-hidden="true"> ×</span><span class="spoken">, </span
              >{{ weapon.count }}</span
            >
          </h3>
          <p v-if="weapon.notes.length" class="weapon-notes">{{ weapon.notes.join(', ') }}</p>
        </div>
        <ReadoutRow v-if="heads.length" :readouts="weapon.readouts" />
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
