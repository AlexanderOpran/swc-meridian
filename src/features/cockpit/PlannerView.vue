<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import type { Control } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import FieldView from '../ground/FieldView.vue'
import CoursePin from '../screens/CoursePin.vue'
import OriginalWay from '../screens/OriginalWay.vue'
import ChartMap from './ChartMap.vue'
import CraftMark from './CraftMark.vue'
import PlanLevel from './PlanLevel.vue'
import TravelMark from './TravelMark.vue'
import WayLink from './WayLink.vue'
import {
  draftOf,
  footing,
  goalOn,
  hereOn,
  targetOf,
  bare,
  type CockpitModel,
  type Field,
  type Planner,
  type Square,
} from './model'

const props = defineProps<{ model: CockpitModel; planner: Planner }>()

// The form of the page holds the plan. A script of the page can fill a field without a change that
// an observer sees, so all fields are read again after every input.
const draft = shallowRef(draftOf(props.planner))
const reread = () => {
  draft.value = draftOf(props.planner)
}
watch(() => props.planner, reread)
function act(run: () => void) {
  run()
  reread()
}
const target = computed(() => targetOf(draft.value))
const travel = computed(() => props.planner.travel)
const chosen = computed(
  () => travel.value.options.find(({ value }) => value === draft.value.travel)?.label ?? '',
)
const stopped = computed(
  () => !props.planner.confirm.enabled || draft.value.gaps.some(({ stops }) => stops),
)
// An empty field dims the key but doesn't disable it, because the game answers that itself.
const ready = computed(() => !stopped.value && !draft.value.gaps.length)

const chart = computed(() => (props.model.sight?.kind === 'map' ? props.model.sight.chart : null))
const ground = computed(() => (props.model.sight?.kind === 'ground' ? props.model.sight : null))
// Null while the plan leads to another place. The map then takes no presses.
const foot = computed(() => footing(props.model.spots, draft.value, props.planner))
const step = computed(() => {
  const level = foot.value && draft.value.levels.find(({ depth }) => depth === 'ground')
  if (!level) return ground.value?.map.path.at(-1) ?? null
  const spot = { x: Number(level.x || NaN), y: Number(level.y || NaN) }
  return Number.isInteger(spot.x) && Number.isInteger(spot.y) ? spot : null
})
function land({ x, y }: Square) {
  const fields = foot.value
  if (!fields) return
  act(() => {
    fields.x.choose(String(x))
    fields.y.choose(String(y))
  })
}
const goal = computed(() => chart.value && goalOn(chart.value, draft.value))
const surface = computed(() => props.planner.levels.find(({ depth }) => depth === 'surface'))
const planet = computed(() => draft.value.levels.find(({ depth }) => depth === 'planet')?.name)
// The numbers on the edge of the map fill the form only while both are about the same planet.
const matches = computed(
  () =>
    !!planet.value && chart.value?.title.toLowerCase() === `planet: ${planet.value.toLowerCase()}`,
)
// True only for a named planet. Coordinates without a name could still be this one.
const elsewhere = computed(
  () =>
    !!planet.value &&
    !!surface.value &&
    /^planet:/iu.test(chart.value?.title ?? '') &&
    !matches.value,
)

const short = ({ label }: Control) => label.replace(/^view\s+/iu, '')
const shown = (view: Control) =>
  !!chart.value?.title.toLowerCase().startsWith(short(view).toLowerCase() + ':')

const now = computed(() => props.model.voyage)
const spot = computed(() => props.model.spots.at(-1))
const settle = (field: Field, event: Event) => {
  const list = event.currentTarget
  if (list instanceof HTMLSelectElement) field.choose(list.value)
}
</script>

<template>
  <div class="planner">
    <section class="present" aria-label="Present course">
      <CraftMark />
      <p v-if="now?.text" class="present-way"><b>{{ now.text }}</b> {{ now.time }}</p>
      <p v-if="now?.destination" class="present-goal">
        Destination <b>{{ bare(now.destination) }}</b>
      </p>
      <p v-if="spot" class="present-spot" :class="{ alone: !now }">
        {{ spot.label }}
        <b><WayLink v-if="spot.name" :way="spot.way">{{ spot.name }}</WayLink> {{ spot.at }}</b>
      </p>
      <p v-for="note in model.notes" :key="note">{{ note }}</p>
    </section>
    <section class="survey" :class="{ busy: planner.busy }" aria-labelledby="map">
      <header>
        <h2 id="map">{{ chart?.title || ground?.title || 'Map' }}</h2>
        <div v-if="planner.views.length" class="views" role="group" aria-label="View">
          <button
            v-for="view in planner.views"
            :key="view.label"
            class="key"
            type="button"
            :aria-label="view.label"
            :title="view.label"
            :aria-pressed="shown(view)"
            :disabled="!view.enabled"
            @click="act(view.press)"
          >
            {{ short(view) }}
          </button>
        </div>
      </header>
      <ChartMap
        v-if="chart"
        :chart="chart"
        :craft="model.ship.name"
        :here="hereOn(chart, model.spots)"
        :goal="goal"
        :x="matches ? (surface?.x ?? null) : null"
        :y="matches ? (surface?.y ?? null) : null"
        @set="(field, value) => act(() => field.choose(value))"
      />
      <FieldView
        v-else-if="ground"
        :map="ground.map"
        :goal="step"
        :walks="!!foot"
        :hint="
          foot
            ? 'Press a square to plan the way there.'
            : 'Point at a square or press it to read it.'
        "
        @press="land"
      />
      <p v-else class="map-off">
        <span v-if="planner.busy">The game draws the map.</span>
        <span v-else>This map is on <OriginalWay />.</span>
      </p>
      <p v-if="elsewhere" class="map-note">
        <UiIcon name="warning" :size="15" />The map shows another planet than the plan.
      </p>
    </section>
    <section class="plan" aria-labelledby="plan">
      <h2 id="plan">{{ planner.title || 'Plan' }}</h2>
      <div class="travel" role="group" :aria-label="travel.label">
        <button
          v-for="option in travel.options"
          :key="option.value"
          class="key"
          type="button"
          :aria-pressed="option.value === draft.travel"
          :disabled="!travel.enabled"
          @click="option.value === draft.travel || act(() => travel.choose(option.value))"
        >
          <TravelMark :kind="option.label" />{{ option.label }}
        </button>
      </div>
      <div class="levels">
        <PlanLevel
          v-for="(level, index) in planner.levels"
          :key="level.depth"
          :level="level"
          :held="
            draft.levels[index] ?? {
              depth: level.depth,
              label: '',
              name: '',
              x: '',
              y: '',
              list: '',
            }
          "
          :gaps="draft.gaps"
          @change="act"
        />
      </div>
      <div class="decide">
        <div class="target" :class="{ ready }">
          <CoursePin :set="ready" :size="26" />
          <p>
            <b class="target-kind">{{ chosen }}</b>
            <span v-if="draft.gaps.length" id="gaps" class="gaps"
              ><UiIcon name="warning" :size="15" />{{
                draft.gaps.map(({ words }) => words).join(' ')
              }}</span
            >
            <template v-else>
              <span v-for="part in target" :key="part.label"
                >{{ part.label }} <b v-if="part.name">{{ part.name }}</b> {{ part.at }}</span
              >
            </template>
          </p>
        </div>
        <div class="keys">
          <button
            :class="ready ? 'primary' : 'secondary'"
            type="button"
            :disabled="stopped"
            :aria-describedby="draft.gaps.length ? 'gaps' : undefined"
            @click="planner.confirm.press()"
          >
            {{ planner.confirm.label }}
          </button>
          <button
            v-if="planner.reset"
            class="secondary"
            type="button"
            :disabled="!planner.reset.enabled"
            @click="act(planner.reset.press)"
          >
            {{ planner.reset.label }}
          </button>
        </div>
      </div>
    </section>
    <section v-for="setting in planner.settings" :key="setting.title" class="setting">
      <h2>{{ setting.title }}</h2>
      <span class="list">
        <select
          :aria-label="setting.title"
          :value="setting.field.value"
          :disabled="!setting.field.enabled"
          @change="settle(setting.field, $event)"
        >
          <option v-for="option in setting.field.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <UiIcon name="down" :size="15" />
      </span>
      <p v-if="setting.note">{{ setting.note }}</p>
    </section>
  </div>
</template>
