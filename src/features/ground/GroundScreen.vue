<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import SightLists from '../location/SightLists.vue'
import ContactList from './ContactList.vue'
import FightCard from './FightCard.vue'
import FieldView from './FieldView.vue'
import { same, type GroundModel, type Spot } from './model'
import TripCard from './TripCard.vue'
import WalkForm from './WalkForm.vue'

const props = defineProps<{ model: GroundModel }>()
const lit = ref<Spot | null>(null)
const lists = useTemplateRef<HTMLElement>('lists')

// Changes go straight into the page's own fields. This copy makes them reactive.
const held = ref({ x: '', y: '' })
watch(
  () => props.model.walk,
  (walk) => {
    held.value = { x: walk?.x.value ?? '', y: walk?.y.value ?? '' }
  },
  { immediate: true },
)
/** The square in the page's form, or the end of the walk under way. */
const target = computed<Spot | null>(() => {
  const { walk, trip } = props.model
  if (!walk) return trip?.to ?? props.model.map.path.at(-1) ?? null
  if (!held.value.x.trim() || !held.value.y.trim()) return null
  const spot = { x: Number(held.value.x), y: Number(held.value.y) }
  const fits = (['x', 'y'] as const).every(
    (name) =>
      Number.isInteger(spot[name]) && spot[name] >= walk[name].min && spot[name] <= walk[name].max,
  )
  return fits ? spot : null
})
/** The page's form starts at 0, 0. Until the player picks a square, that is not shown as a goal. */
const picked = ref(false)
const chosen = computed(() => {
  const { walk } = props.model
  const start = walk && { x: walk.x.min, y: walk.y.min }
  return picked.value || !same(target.value, start)
})
const goal = computed(() => (chosen.value ? target.value : null))
function set(axis: 'x' | 'y', value: string) {
  const field = props.model.walk?.[axis]
  if (!field) return
  field.set(value)
  picked.value = true
  held.value = { ...held.value, [axis]: field.value }
}
function press(spot: Spot) {
  if (props.model.walk) {
    set('x', String(spot.x))
    set('y', String(spot.y))
    return
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  lists.value
    ?.querySelector(`[data-spot="${spot.x} ${spot.y}"]`)
    ?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })
}
</script>

<template>
  <div class="ground">
    <p v-if="model.notice" class="ground-notice" :class="{ warning: model.notice.warning }">
      <UiIcon :name="model.notice.warning ? 'warning' : 'check'" :size="16" />{{
        model.notice.text
      }}
    </p>
    <section class="map-card" aria-label="Ground map">
      <FieldView
        v-model:lit="lit"
        :map="model.map"
        :goal="goal"
        :walks="!!model.walk"
        chosen
        :hint="
          model.walk
            ? 'Press a square to choose where you walk.'
            : 'Point at a square or press it to read it.'
        "
        @press="press"
      >
        <dl>
          <div v-if="model.party">
            <dt>Party size</dt>
            <dd>{{ model.party }}</dd>
          </div>
          <div v-for="{ label, value, good } in model.conditions" :key="label">
            <dt>{{ label }}</dt>
            <dd :class="good ? 'good' : 'poor'">{{ value }}</dd>
          </div>
        </dl>
      </FieldView>
    </section>
    <div ref="lists" class="beside">
      <FightCard
        v-if="model.map.shots.length || model.reports.length"
        :map="model.map"
        :reports="model.reports"
        :calls="model.calls"
      />
      <WalkForm
        v-if="model.walk"
        :walk="model.walk"
        :held="held"
        :target="target"
        :chosen="chosen"
        :here="model.map.here"
        @set="set"
        @pick="press"
      />
      <TripCard v-if="model.trip" :trip="model.trip" :here="model.map.here" />
      <ContactList
        v-if="(model.walk || model.trip) && model.map.contacts.length"
        v-model:lit="lit"
        :map="model.map"
        :goal="goal"
        :sets="!!model.walk"
        @press="press"
      />
      <SightLists
        v-if="model.lists.length"
        v-model:lit="lit"
        :lists="model.lists"
        :room="0"
        mapped
      />
      <ul v-if="model.notes.length" class="ground-notes">
        <li v-for="note in model.notes" :key="note">{{ note }}</li>
      </ul>
    </div>
  </div>
</template>
