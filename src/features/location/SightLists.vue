<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import OriginalWay from '../screens/OriginalWay.vue'
import MarkMenu from './MarkMenu.vue'
import { matching, toneOf, type SightList, type Spot } from './model'

const props = defineProps<{
  lists: readonly SightList[]
  /** The player's room. A change resets the search and closes long groups. */
  room: number
  /** With a map beside the lists, a group shows its square and lights it on hover. */
  mapped?: boolean
}>()
const lit = defineModel<Spot | null>('lit', { default: null })
const query = ref('')
const whole = ref<ReadonlySet<number>>(new Set())
/** A longer group shows this many rows and a key for the rest. */
const few = 8

/** Short lists get no search field, and then an old query must not filter them. */
const long = computed(
  () => props.lists.flatMap(({ groups }) => groups).flatMap(({ sights }) => sights).length > 14,
)
watch(
  () => props.room,
  () => {
    query.value = ''
    whole.value = new Set()
  },
)
const shown = computed(() =>
  props.lists.map((list) => ({
    ...list,
    groups: list.groups.map((group) => {
      const found = matching(group.sights, long.value ? query.value : '')
      const short = found.length > few && !whole.value.has(group.key)
      return { ...group, found: found.length, shown: short ? found.slice(0, few) : found, short }
    }),
  })),
)
function open(key: number) {
  whole.value = new Set([...whole.value, key])
}
</script>

<template>
  <div class="around">
    <label v-if="long" class="text-field around-find"
      ><UiIcon name="search" :size="16" /><span class="spoken"
        >Find someone or something: {{ props.lists[0]?.title }}</span
      ><input
        v-model="query"
        type="search"
        autocomplete="off"
        placeholder="Find someone or something"
        @keydown.esc.stop="query = ''"
    /></label>
    <section v-for="list in shown" :key="list.key" class="sights" :aria-label="list.title">
      <h2 v-if="list.title">{{ list.title }}</h2>
      <p v-for="note in list.notes" :key="note" class="around-none">{{ note }}</p>
      <div class="sight-groups">
        <div
          v-for="group in list.groups"
          :key="group.key"
          class="sight-group"
          :class="{
            lit: mapped && lit && group.at && lit.x === group.at.x && lit.y === group.at.y,
          }"
          :data-spot="mapped && group.at ? `${group.at.x} ${group.at.y}` : undefined"
          @pointerenter="mapped && (lit = group.at)"
          @pointerleave="mapped && (lit = null)"
        >
          <h3 v-if="group.name">
            {{ group.name }}<span v-if="group.count" class="sight-count">{{ group.count }}</span
            ><span v-if="mapped && group.at" class="sight-spot"
              ><span class="spoken">at </span>{{ group.at.x }}, {{ group.at.y }}</span
            >
          </h3>
          <ul v-if="group.shown.length" class="sight-rows">
            <li v-for="sight in group.shown" :key="sight.key" class="sight">
              <span class="sight-art"><ArtCanvas v-if="sight.paint" :paint="sight.paint" /></span>
              <div class="sight-words">
                <p class="sight-name">
                  <a v-if="sight.href" :href="sight.href">{{ sight.name }}</a
                  ><strong v-else>{{ sight.name }}</strong><MarkMenu :sight="sight" />
                </p>
                <p class="sight-facts">
                  <span v-if="sight.kind">{{ sight.kind }}</span>
                  <span v-for="fact in sight.facts" :key="fact.label" class="sight-fact"
                    ><i>{{ fact.label }}</i>
                    <a v-if="fact.href" :href="fact.href">{{ fact.value }}</a
                    ><template v-else>{{ fact.value }}</template></span
                  >
                </p>
              </div>
              <div v-if="sight.meters.length" class="sight-meters">
                <div
                  v-for="(meter, index) in sight.meters"
                  :key="index"
                  class="gauge"
                  :class="toneOf(meter.label, meter.percent)"
                  role="meter"
                  :aria-label="[sight.name, meter.label].filter(Boolean).join(', ')"
                  aria-valuemin="0"
                  :aria-valuemax="meter.max"
                  :aria-valuenow="meter.value"
                  :aria-valuetext="meter.text"
                >
                  <span class="gauge-words" aria-hidden="true"
                    ><i>{{ meter.label }}</i><b>{{ meter.text }}</b></span
                  >
                  <span class="gauge-bar"
                    ><span :style="{ inlineSize: meter.percent + '%' }"></span
                  ></span>
                </div>
              </div>
              <div v-if="sight.actions.length" class="sight-actions">
                <template v-for="action in sight.actions" :key="action.key">
                  <a
                    v-if="action.href"
                    class="key"
                    :href="action.href"
                    :title="action.note || undefined"
                    >{{ action.label }}<span class="spoken"> {{ sight.name }}</span></a
                  >
                  <button
                    v-else
                    class="key"
                    type="button"
                    :class="{ danger: action.grave }"
                    :title="action.note || undefined"
                    :disabled="!action.enabled"
                    @click="action.press()"
                  >
                    {{ action.label }}<span class="spoken"> {{ sight.name }}</span>
                  </button>
                </template>
              </div>
            </li>
          </ul>
          <p v-else-if="group.sights.length" class="around-none">Nobody here matches.</p>
          <button v-if="group.short" class="key more" type="button" @click="open(group.key)">
            Show all {{ group.found }}
          </button>
          <p v-if="group.unread" class="around-none">{{ group.unread }} more on <OriginalWay />.</p>
        </div>
      </div>
    </section>
  </div>
</template>
