<script setup lang="ts">
import { computed } from 'vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { damageOf, restOf, type Readout, type Weapon } from './model'

const props = defineProps<{ weapon: Weapon; mount: string; readouts: readonly Readout[] }>()
const damage = computed(() => damageOf(props.weapon))
const rest = computed(() => restOf(props.weapon))

/** Up to so many points each get a cell of their own, so they can be counted. */
const countable = (max: number) => max <= 24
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
    <dl class="readouts">
      <div
        v-for="readout in readouts"
        :key="readout.label"
        class="readout"
        :class="{ cells: countable(readout.max), unread: !readout.text }"
        :style="{
          '--from': readout.from / readout.max,
          '--to': readout.to / readout.max,
          '--max': readout.max,
        }"
      >
        <dt>{{ readout.label }}</dt>
        <dd>
          <template v-if="readout.text">{{ readout.text }}</template
          ><template v-else
            ><span aria-hidden="true">–</span><span class="spoken">not stated</span></template
          >
        </dd>
        <i class="readout-bar" aria-hidden="true"></i>
      </div>
    </dl>
  </li>
</template>
