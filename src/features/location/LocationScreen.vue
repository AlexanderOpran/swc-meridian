<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import CompassKeys from './CompassKeys.vue'
import DeckPlan from './DeckPlan.vue'
import { onward, roomSign } from './glyphs'
import { doorways, sideOf, wayTo, type LocationModel, type SightList, type Way } from './model'
import SightLists from './SightLists.vue'
import SignGlyph from './SignGlyph.vue'
import { listed } from '../screens/words'

const props = defineProps<{ model: LocationModel }>()
/** The room under attention: on the plan, at the compass or in the list of names. */
const lit = ref<number | null>(null)
const way = computed(() =>
  lit.value === null ? [] : wayTo(props.model.passages, props.model.here.key, lit.value),
)
const roomOf = (key: number | null) => props.model.rooms.find((room) => room.key === key)
const here = computed(() => roomOf(props.model.here.key))

function far(key: number): string {
  const room = roomOf(key)
  if (!room || !here.value || room.here) return ''
  if (room.near) return ['Next door', sideOf(here.value, room)].filter(Boolean).join(', ')
  const count = wayTo(props.model.passages, here.value.key, key).length - 1
  return count > 0 ? doorways(count) : ''
}
const looking = computed(() => {
  const room = roomOf(lit.value)
  if (!room) return null
  return {
    name: room.name || 'Unnamed room',
    words: room.here
      ? 'You are here'
      : room.enabled
        ? far(room.key)
        : 'The map offers no way there',
  }
})

/** Who is in this room belongs to the room. Everyone else belongs to the craft around it. */
const isNear = ({ title }: SightList) => /\broom\b/iu.test(title)
const inRoom = computed(() => props.model.lists.filter(isNear))
const beyond = computed(() => props.model.lists.filter((list) => !isNear(list)))

// The next room puts new keys under the same hand. The second half of a double click belongs to
// the room that is already behind the player.
let movedAt = -Infinity
const arrival = ref('')
watch(
  () => props.model.here.key,
  () => {
    movedAt = performance.now()
    arrival.value = `You are now in ${props.model.here.name}.`
  },
)
function follow(next: Way, event: MouseEvent) {
  if (event.detail > 1 && performance.now() - movedAt < 500) return
  next.walk()
}
</script>

<template>
  <div class="location">
    <p class="spoken" role="status">{{ arrival }}</p>
    <section class="plan" aria-label="Room map">
      <header class="plan-head">
        <ArtCanvas v-if="model.craft?.paint" :paint="model.craft.paint" />
        <h2 v-if="model.craft">
          <a v-if="model.craft.href" :href="model.craft.href">{{ model.craft.name }}</a>
          <template v-else>{{ model.craft.name }}</template>
        </h2>
        <p v-if="model.floor">{{ model.floor }}</p>
      </header>
      <DeckPlan v-model:lit="lit" :model="model" :way="way" @walk="$event.walk()" />
      <!-- What a room is and how far away, always in the same line. -->
      <p class="plan-foot" aria-hidden="true">
        <template v-if="looking"
          ><b>{{ looking.name }}</b><span>{{ looking.words }}</span></template
        >
        <template v-else>Press a room to walk there.</template>
      </p>
    </section>

    <section class="room" :aria-label="model.here.name">
      <header class="room-head">
        <span class="room-art"
          ><ArtCanvas v-if="model.here.paint" :paint="model.here.paint"
        /></span>
        <div>
          <p class="room-you">You are in</p>
          <h2>{{ model.here.name }}</h2>
          <p v-if="model.party" class="room-party">Party size {{ model.party }}</p>
        </div>
      </header>
      <p v-if="model.here.about" class="room-about">{{ model.here.about }}</p>
      <p v-for="note in model.notes" :key="note" class="room-about">{{ note }}</p>
      <div v-if="model.actions.length" class="room-actions">
        <template v-for="action in model.actions" :key="action.key">
          <a v-if="action.href" class="key" :href="action.href" :title="action.note || undefined"
            >{{ action.label }}<SignGlyph :d="onward" :size="17"
          /></a>
          <button
            v-else
            class="key"
            type="button"
            :title="action.note || undefined"
            :disabled="!action.enabled"
            @click="action.press()"
          >
            {{ action.label }}
          </button>
        </template>
      </div>
      <div class="walk" :class="{ many: model.goals.length > 3 }">
        <CompassKeys v-if="model.ways.length" :model="model" @walk="follow" @light="lit = $event" />
        <div v-if="model.goals.length" class="goals" role="group" aria-label="Move to room">
          <h3>Move to room</h3>
          <button
            v-for="goal in model.goals"
            :key="goal.key"
            class="goal key"
            type="button"
            :disabled="!goal.enabled"
            @click="goal.walk()"
            @focus="lit = goal.room"
            @blur="lit = null"
            @pointerenter="lit = goal.room"
            @pointerleave="lit = null"
          >
            <SignGlyph :d="roomSign(goal.label) ?? onward" :size="20" />
            <span class="goal-name"
              >{{ goal.label
              }}<small v-if="far(goal.room)"
                ><span class="spoken">, </span>{{ far(goal.room) }}</small
              ></span
            >
          </button>
        </div>
      </div>
      <p v-if="model.forks.length" class="room-about">
        More than one room lies {{ listed(model.forks) }}. Press the one you want on the map.
      </p>
    </section>

    <SightLists v-if="inRoom.length" class="in-room" :lists="inRoom" :room="model.here.key" />
    <SightLists v-if="beyond.length" class="beyond" :lists="beyond" :room="model.here.key" />
  </div>
</template>
