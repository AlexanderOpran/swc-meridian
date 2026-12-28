<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import SightLists from '../location/SightLists.vue'
import ContactList from './ContactList.vue'
import FightCard from './FightCard.vue'
import FieldView from './FieldView.vue'
import type { GroundModel, Spot } from './model'
import TripCard from './TripCard.vue'
import WalkForm from './WalkForm.vue'

const props = defineProps<{ model: GroundModel }>()
const lit = ref<Spot | null>(null)
const lists = useTemplateRef<HTMLElement>('lists')

// The original fields get every change at once, so what is read here is what Go sends.
const held = ref({ x: '', y: '' })
watch(
  () => props.model.walk,
  (walk) => {
    held.value = { x: walk?.x.value ?? '', y: walk?.y.value ?? '' }
  },
  { immediate: true },
)
const goal = computed<Spot | null>(() => {
  const { walk, trip } = props.model
  // A walk under way has its goal already. The scanner draws only the way there.
  if (!walk) return trip?.to ?? props.model.map.path.at(-1) ?? null
  if (!held.value.x.trim() || !held.value.y.trim()) return null
  const spot = { x: Number(held.value.x), y: Number(held.value.y) }
  const fits = (['x', 'y'] as const).every(
    (name) =>
      Number.isInteger(spot[name]) && spot[name] >= walk[name].min && spot[name] <= walk[name].max,
  )
  return fits ? spot : null
})
/** The page starts with 0, 0. The line below the map speaks of a goal once the player set one. */
const chosen = ref(false)
function set(axis: 'x' | 'y', value: string) {
  const field = props.model.walk?.[axis]
  if (!field) return
  field.set(value)
  chosen.value = true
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
        :chosen="chosen"
        :hint="
          model.walk
            ? 'Press a square to walk there next.'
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
        :goal="goal"
        :here="model.map.here"
        @set="set"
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
