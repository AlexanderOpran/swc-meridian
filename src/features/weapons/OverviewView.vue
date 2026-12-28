<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '../../ui/icons'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import VitalGauge from './VitalGauge.vue'
import WeaponLine from './WeaponLine.vue'
import {
  called,
  readiness,
  readouts,
  stateOf,
  weaponsOf,
  type OverviewModel,
  type Readiness,
} from './model'

const props = defineProps<{ model: OverviewModel }>()

const lamps: Readonly<Record<Readiness, IconName>> = {
  ready: 'check',
  waiting: 'clock',
  unarmed: 'close',
  down: 'warning',
}
const names = computed(() => called(props.model.fighters))
const measure = computed(() => readouts(props.model.fighters.flatMap(weaponsOf)))
const heads = computed(() => {
  const [first] = props.model.fighters.flatMap(weaponsOf)
  return first ? measure.value(first).map(({ label }) => label) : []
})
/** Ready first, then every other state in the order of the page. */
const states = computed(() => {
  const counts = new Map<string, { count: number; ready: boolean }>([
    ['Ready', { count: 0, ready: true }],
  ])
  for (const fighter of props.model.fighters) {
    const words = stateOf(fighter)
    const ready = readiness(fighter) === 'ready'
    counts.set(words, { count: (counts.get(words)?.count ?? 0) + 1, ready })
  }
  return Array.from(counts, ([words, state]) => ({ words, ...state }))
})
</script>

<template>
  <div class="overview">
    <header class="sights sights-head">
      <h2 class="spoken">Squad weapons</h2>
      <p
        v-for="state in states"
        :key="state.words"
        class="figure"
        :class="{ ready: state.ready && state.count, none: !state.count }"
      >
        <b class="figure-value">{{ state.count }}</b> {{ state.words }}
      </p>
    </header>
    <div class="arsenal" :style="{ '--instruments': heads.length }">
      <div v-if="heads.length" class="heads" aria-hidden="true">
        <span class="readouts"><span v-for="head in heads" :key="head">{{ head }}</span></span>
      </div>
      <section
        v-for="fighter in model.fighters"
        :key="fighter.key"
        class="fighter"
        :class="readiness(fighter)"
        :aria-labelledby="'fighter-' + fighter.key"
      >
        <div class="fighter-who">
          <span class="fighter-face"
            ><ArtCanvas v-if="fighter.paint" :paint="fighter.paint" /><i class="veil"></i
          ></span>
          <h3 :id="'fighter-' + fighter.key">{{ names.get(fighter.key) }}</h3>
          <p
            class="fighter-state"
            :title="
              readiness(fighter) === 'ready' ? 'The page marks no fire delay here' : undefined
            "
          >
            <UiIcon :name="lamps[readiness(fighter)]" :size="15" />{{ stateOf(fighter) }}
          </p>
          <div class="fighter-health">
            <VitalGauge
              v-for="gauge in fighter.gauges"
              :key="gauge.label"
              :gauge="gauge"
              :whose="names.get(fighter.key) ?? ''"
            />
          </div>
          <div v-if="fighter.acts.length" class="fighter-keys">
            <template v-for="act in fighter.acts" :key="act.label">
              <a v-if="act.href" class="key" :href="act.href" :title="act.note || undefined">{{
                act.label
              }}</a>
              <button
                v-else
                class="key"
                type="button"
                :title="act.note || undefined"
                :disabled="!act.control?.enabled"
                @click="act.control?.press()"
              >
                {{ act.label }}
              </button>
            </template>
          </div>
        </div>
        <ul v-if="weaponsOf(fighter).length" class="weapons">
          <template v-for="mount in fighter.mounts" :key="mount.label">
            <WeaponLine
              v-for="weapon in mount.weapons"
              :key="weapon.key"
              :weapon="weapon"
              :mount="mount.label"
              :readouts="measure(weapon)"
            />
          </template>
        </ul>
        <p v-else class="unarmed-words">No weapon is listed here.</p>
      </section>
    </div>
  </div>
</template>
