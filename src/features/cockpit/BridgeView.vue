<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import FieldView from '../ground/FieldView.vue'
import { words } from '../ground/model'
import ArtCanvas from '../screens/ArtCanvas.vue'
import OriginalWay from '../screens/OriginalWay.vue'
import ChartMap from './ChartMap.vue'
import CourseLine from './CourseLine.vue'
import MeterRow from './MeterRow.vue'
import ShipCard from './ShipCard.vue'
import WayLink from './WayLink.vue'
import WeaponList from './WeaponList.vue'
import {
  armsOf,
  cargoOf,
  conditionOf,
  hereOn,
  isGuard,
  loadsOf,
  type CockpitModel,
  type Line,
} from './model'

const props = defineProps<{ model: CockpitModel }>()
const view = computed(() => (props.model.sight?.kind === 'window' ? props.model.sight.layers : []))
const chart = computed(() => (props.model.sight?.kind === 'map' ? props.model.sight.chart : null))
const ground = computed(() => (props.model.sight?.kind === 'ground' ? props.model.sight.map : null))
// Without a course the place where the ship is becomes the headline.
const headline = computed(
  () =>
    props.model.voyage?.text ||
    props.model.spots.findLast(({ name }) => name)?.name ||
    props.model.notes[0] ||
    props.model.ship.name,
)
const lines = computed(() => props.model.notes.filter((note) => note !== headline.value))

const condition = computed(() => conditionOf(props.model.cards))
const guards = computed(() => condition.value?.rows.filter(isGuard) ?? [])
const motion = computed(() => condition.value?.rows.filter((row) => !isGuard(row)) ?? [])
/** The page shows two kinds of picture without a figure: what the ship can do, and links to news. */
const traits = computed(() => condition.value?.marks.filter(({ way }) => !way) ?? [])
const news = computed(() => condition.value?.marks.filter(({ way }) => way) ?? [])
/** False for a title such as “No New Event”. */
/** Where a walk on the ground leads. The course of a ship names its own destination. */
const walk = computed(() => {
  const path = ground.value?.path ?? []
  const end = path.length > 1 ? path.at(-1) : null
  return end ? words(end) : ''
})
const affirms = ({ value }: Line) => !/^no\b/iu.test(value)
const cargo = computed(() => {
  const card = cargoOf(props.model.cards)
  return card && { title: card.title, ...loadsOf(card) }
})
const arms = computed(() => armsOf(props.model.cards))
const others = computed(() =>
  props.model.cards.filter(
    ({ title }) =>
      ![condition.value, cargo.value, arms.value].some((card) => card?.title === title),
  ),
)
</script>

<template>
  <div class="bridge">
    <section class="scene" aria-label="Where the ship is">
      <ArtCanvas v-if="view[0]" class="mood" :paint="view[0]" />
      <div class="statement">
        <h2 class="headline">{{ headline }}</h2>
        <p v-if="model.voyage?.time" class="time">{{ model.voyage.time }}</p>
        <p v-for="line in lines" :key="line" class="word">{{ line }}</p>
      </div>
      <CourseLine :spots="model.spots" :destination="model.voyage?.destination || walk" />
      <div v-if="view.length" class="window" role="img" aria-label="View out of the window">
        <ArtCanvas v-for="(layer, index) in view" :key="index" :paint="layer" />
      </div>
      <div v-else-if="chart" class="scope">
        <ChartMap :chart="chart" :here="hereOn(chart, model.spots)" :craft="model.ship.name" />
      </div>
      <div v-else-if="ground" class="scope below">
        <FieldView
          :map="ground"
          :goal="ground.path.at(-1) ?? null"
          :walks="false"
          hint="Point at a square or press it to read it."
        />
      </div>
      <p v-else-if="model.unseen" class="scope-off">The view is on <OriginalWay />.</p>
    </section>
    <div class="desk">
      <section v-if="condition" class="condition" aria-labelledby="condition">
        <header>
          <h2 id="condition">{{ condition.title }}</h2>
          <WayLink
            v-for="item in news"
            :key="item.value"
            class="news"
            :class="{ fresh: affirms(item) }"
            :way="item.way"
            ><UiIcon name="clock" :size="15" />{{ item.value }}</WayLink
          >
        </header>
        <div class="gauges guards">
          <template v-for="row in guards" :key="row.label">
            <MeterRow
              v-for="(meter, index) in row.meters"
              :key="index"
              guard
              :label="row.meters.length > 1 ? `${row.label} ${index + 1}` : row.label"
              :meter="meter"
            />
          </template>
        </div>
        <div class="gauges motion">
          <template v-for="row in motion" :key="row.label">
            <MeterRow
              v-for="(meter, index) in row.meters"
              :key="index"
              guard
              :label="row.label"
              :meter="meter"
            />
            <div v-if="row.text" class="gauge">
              <span class="gauge-name">{{ row.label }}</span
              ><span class="gauge-value"><b class="gauge-now">{{ row.text }}</b></span>
            </div>
          </template>
        </div>
        <ul v-if="traits.length" class="traits">
          <li v-for="trait in traits" :key="trait.value" :class="{ lacking: !affirms(trait) }">
            <UiIcon :name="affirms(trait) ? 'check' : 'close'" :size="15" />{{ trait.value }}
          </li>
        </ul>
      </section>
      <section v-if="cargo" class="cargo" aria-labelledby="cargo">
        <h2 id="cargo">{{ cargo.title }}</h2>
        <MeterRow
          v-for="load in cargo.loads"
          :key="load.label"
          :label="load.label"
          :meter="load.meter"
          :left="load.left"
        />
        <dl v-if="cargo.rest.length" class="facts sizes">
          <div v-for="row in cargo.rest" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.text }}</dd>
          </div>
        </dl>
      </section>
      <WeaponList v-if="arms" :card="arms" />
      <section v-for="card in others" :key="card.title" class="other">
        <h2>{{ card.title }}</h2>
        <template v-for="row in card.rows" :key="row.label">
          <MeterRow
            v-for="(meter, index) in row.meters"
            :key="index"
            :label="row.label"
            :meter="meter"
          />
        </template>
        <dl class="facts">
          <div v-for="row in card.rows.filter(({ text }) => text)" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.text }}</dd>
          </div>
        </dl>
      </section>
      <ShipCard :ship="model.ship" />
    </div>
  </div>
</template>
