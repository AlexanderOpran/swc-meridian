<script setup lang="ts">
import { computed, provide, shallowRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import BodyDrawing from '../equipment/BodyDrawing.vue'
import { ghosts } from '../equipment/ghosts'
import { figureKey, seats, type Area, type Look } from '../equipment/model'
import SlotSign from '../equipment/SlotSign.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import LoadMeter from '../screens/LoadMeter.vue'
import { free, locked, worn, type Npc, type Place } from './model'

/** One NPC in full gear. Pointing at a piece or at a free place shows it on the body. */
const props = defineProps<{ npc: Npc }>()
provide(figureKey, props.npc.figure)

const rank = ({ code }: Place) => {
  const at = seats.findIndex((seat) => seat.code === code)
  return at < 0 ? seats.length : at
}
const byRank = (places: readonly Place[]) => places.toSorted((a, b) => rank(a) - rank(b))
const gear = computed(() => byRank(worn(props.npc)))
const spare = computed(() => byRank([...free(props.npc), ...locked(props.npc)]))
const open = computed(() => free(props.npc).length)

// Shallow, because `states` compares the place itself and not a proxy of it.
const near = shallowRef<Place | null>(null)
const states = computed(
  () =>
    new Map<Area, Look>(
      props.npc.places.flatMap((place) => {
        const seat = seats.find(({ code }) => code === place.code)
        const use = place.locked ? 'locked' : place.type ? 'worn' : 'free'
        return seat ? [[seat.area, { use, aimed: near.value === place && !place.locked }]] : []
      }),
    ),
)
</script>

<template>
  <article class="npc" :aria-label="npc.name">
    <header class="npc-head">
      <span class="npc-face"><ArtCanvas v-if="npc.art" :paint="npc.art" /></span>
      <div class="npc-title">
        <h3>{{ npc.name }}</h3>
        <p>{{ npc.kind }}</p>
      </div>
      <dl v-if="npc.facts.length" class="npc-facts">
        <div v-for="fact in npc.facts" :key="fact.label">
          <dt>{{ fact.label }}</dt>
          <dd>{{ fact.value }}</dd>
        </div>
      </dl>
    </header>
    <div class="npc-body"><BodyDrawing :states="states" alone /></div>
    <div class="npc-kit">
      <h4 v-if="gear.length">Worn <b>{{ gear.length }}</b></h4>
      <ul v-if="gear.length" class="npc-gear">
        <li
          v-for="place in gear"
          :key="place.name"
          @pointerenter="near = place"
          @pointerleave="near = null"
        >
          <span class="npc-art"><ArtCanvas v-if="place.paint" :paint="place.paint" /></span>
          <strong>{{ place.type }}</strong>
          <span class="npc-place">{{ place.name }}</span>
        </li>
      </ul>
      <p v-else class="npc-bare">{{ npc.name }} wears no gear.</p>
      <template v-if="spare.length">
        <h4>Free <b>{{ open }}</b></h4>
        <ul class="npc-spare">
          <li
            v-for="place in spare"
            :key="place.name"
            :class="{ locked: place.locked }"
            :title="place.locked ? `${place.name}: ${place.locked}` : place.name"
            @pointerenter="near = place"
            @pointerleave="near = null"
          >
            <SlotSign v-if="ghosts[place.code]" :ghost="ghosts[place.code]!" :code="place.code" />
            <UiIcon v-if="place.locked" class="lock" name="private" :size="12" />
            <span class="spoken">{{ place.name }}{{ place.locked && `, ${place.locked}` }}</span>
          </li>
        </ul>
      </template>
      <div v-if="npc.weight || npc.volume" class="npc-load">
        <LoadMeter v-if="npc.weight" label="Weight" unit="kg" :load="npc.weight" />
        <LoadMeter v-if="npc.volume" label="Volume" unit="m³" :load="npc.volume" />
      </div>
    </div>
    <footer class="npc-foot">
      <a v-if="npc.manage" class="key" :href="npc.manage.href"
        >Manage items<span class="spoken"> of {{ npc.name }}</span><UiIcon name="right" :size="15"
      /></a>
      <a v-for="link in npc.links" :key="link.label" class="npc-way" :href="link.href">{{
        link.label
      }}</a>
    </footer>
  </article>
</template>
