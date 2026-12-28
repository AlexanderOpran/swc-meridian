<script setup lang="ts">
import { computed } from 'vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import ReadoutRow from './ReadoutRow.vue'
import { damageOf, restOf, type Readout, type Weapon } from './model'

const props = defineProps<{ weapon: Weapon; mount: string; readouts: readonly Readout[] }>()
const damage = computed(() => damageOf(props.weapon))
const rest = computed(() => restOf(props.weapon))
</script>

<template>
  <li class="weapon">
    <span class="weapon-art" :class="{ pair: weapon.paints.length > 1 }">
      <ArtCanvas v-for="(paint, index) in weapon.paints" :key="index" :paint="paint" />
    </span>
    <div class="weapon-name">
      <h4>{{ weapon.name }}</h4>
      <p v-if="weapon.given" class="weapon-given">{{ weapon.given }}</p>
      <p class="weapon-facts">
        <span v-if="mount">{{ mount }}</span><span v-if="damage">{{ damage }}</span
        ><span v-if="weapon.note">{{ weapon.note }}</span
        ><span v-for="fact in rest" :key="fact.label">{{ fact.label }}: {{ fact.value }}</span>
      </p>
    </div>
    <ReadoutRow :readouts="readouts" />
  </li>
</template>
