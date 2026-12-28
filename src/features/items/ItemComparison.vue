<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watchPostEffect } from 'vue'
import type { ItemsController } from '../../integration/items'
import UiIcon from '../../ui/UiIcon.vue'
import ItemPortrait from './ItemPortrait.vue'
import ItemStatusLines from './ItemStatusLines.vue'
import WorldMark from './WorldMark.vue'
import { readStatus } from './facts'
import { needsAttention, placeOf, stopOf } from './locations'
import type { Item, ItemStatus } from './model'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const sheet = useTemplateRef<HTMLElement>('sheet')
const scroller = useTemplateRef<HTMLElement>('scroller')
const view = computed(() => props.controller.state.value)
const edge = computed(() => props.controller.edge.value)

/**
 * True when all selected items share a value. Such a row is dimmed, so the rows that differ stand
 * out.
 */
function agree(read: (item: Item) => string) {
  const [first, ...others] = view.value.selected.map(read)
  return others.every((value) => value === first)
}
/** Same order as on the cards and in the reading. */
const readings = computed(() =>
  view.value.selected.map((item) => {
    const { alerts, condition, measured, facts } = readStatus(item)
    const state = [...alerts, ...(condition ? [condition] : []), ...measured]
    return { item, state, facts }
  }),
)
const labels = computed(() => [
  ...new Set(readings.value.flatMap(({ facts }) => facts.map(({ label }) => label))),
])
const factOf = (reading: (typeof readings.value)[number], label: string) =>
  reading.facts.filter((fact) => fact.label === label).map(({ line }) => line)
const words = (lines: readonly ItemStatus[]) => lines.map((line) => line.text).join('\n')
const facts = computed(() =>
  labels.value.map((label) => {
    const [first, ...others] = readings.value.map((reading) => words(factOf(reading, label)))
    return { label, same: others.every((value) => value === first) }
  }),
)
const noteOf = (item: Item, label: string) =>
  item.notes.find((note) => note.label === label)?.value ?? ''
const notes = computed(() =>
  [...new Set(view.value.selected.flatMap((item) => item.notes.map(({ label }) => label)))].map(
    (label) => ({ label, same: agree((item) => noteOf(item, label)) }),
  ),
)
/** The location without the place itself, which the row already names. */
const beyond = (item: Item) =>
  item.location.filter((stop) => stop.name && stop !== stopOf(item)).map(({ name }) => name)
const same = computed(() => {
  const [first, ...others] = readings.value.map(({ state }) => words(state))
  return {
    type: agree((item) => item.type),
    location: agree((item) => item.location.map(({ name }) => name).join('\n')),
    status: others.every((value) => value === first),
  }
})

/** Pixels. When not all columns fit, half of the next one stays visible as a hint to scroll. */
const least = 184
const names = 132
const roomy = 210
/** Ends at the right edge of a card column, so the sheet never covers half a card. */
const width = ref(0)
const margin = 14
watchPostEffect(() => {
  const start = edge.value.left + margin
  const need = names + view.value.selected.length * roomy
  const end = props.controller.columns().find((right) => right - start >= need)
  width.value = end ? end - start : 0
})
const room = ref(0)
const column = computed(() => {
  const space = room.value - names
  const count = view.value.selected.length
  if (space < least || count * least <= space) return undefined
  return space / (Math.max(1, Math.floor(space / least - 0.5)) + 0.5)
})

watchPostEffect((cleanup) => {
  const panel = sheet.value
  if (!panel) return
  if (!panel.matches(':popover-open')) panel.showPopover?.()
  const cover = () => {
    props.controller.cover(panel.offsetHeight)
    room.value = scroller.value?.clientWidth ?? 0
  }
  cover()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(cover)
  observer.observe(panel)
  cleanup(() => observer.disconnect())
})
onBeforeUnmount(() => props.controller.cover(0))
</script>

<template>
  <!-- Not modal. The list behind it stays usable, and another check adds a column. -->
  <section
    ref="sheet"
    popover="manual"
    role="dialog"
    aria-labelledby="comparison-title"
    class="item-inspection comparing"
    :style="{
      '--m-left': edge.left + 'px',
      '--m-right': edge.right + 'px',
      '--m-dock': edge.bottom + 'px',
      '--m-columns': view.selected.length,
      '--m-sheet': width ? width + 'px' : undefined,
      '--m-column': column ? column + 'px' : undefined,
    }"
  >
    <div class="sheet-bar">
      <h2 id="comparison-title">Comparing {{ view.selected.length }} items</h2>
      <span v-if="view.hiddenChecks" class="comparison-note">
        <UiIcon name="warning" :size="15" /> {{ view.hiddenChecks }} more out of view
      </span>
      <!-- The game can keep checks on rows that this page doesn't show. Only its own notice
           counts them. -->
      <span v-else-if="controller.notice.value.text" class="comparison-note">
        <UiIcon name="warning" :size="15" /> {{ controller.notice.value.text }}
      </span>
      <button
        v-if="tools"
        type="button"
        class="quiet"
        aria-label="Open Personal Notes"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <UiIcon name="log" :size="17" /> <span>Open Personal Notes</span>
      </button>
      <button
        class="icon-button return-to-list"
        type="button"
        aria-label="Back to items"
        title="Back to items (Esc)"
        aria-keyshortcuts="Escape"
        @click="controller.close()"
      >
        <UiIcon name="close" :size="17" />
      </button>
    </div>
    <!-- Focusable, so the arrow keys can scroll to a column past the edge. -->
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      ref="scroller"
      class="comparison-scroll"
      role="region"
      aria-labelledby="comparison-title"
      tabindex="0"
    >
      <table class="item-compare" aria-labelledby="comparison-title">
        <thead>
          <tr>
            <td></td>
            <th
              v-for="item in view.selected"
              :key="item.key"
              scope="col"
              :class="{ attention: needsAttention(item) }"
            >
              <button
                type="button"
                class="item-reference"
                :title="'Find ' + item.name"
                @click="controller.locate(item.key)"
                @pointerenter="controller.sight(item.key)"
                @pointerleave="controller.sight(null)"
                @focus="controller.sight(item.key)"
                @blur="controller.sight(null)"
              >
                <span v-if="item.artwork" class="reference-art">
                  <ItemPortrait :item="item" :paint="controller.paint" thumbnail />
                </span>
                <span><span class="spoken">Find </span>{{ item.name }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr :class="{ same: same.type }">
            <th scope="row">Type <small v-if="same.type">Same</small></th>
            <td v-for="item in view.selected" :key="item.key">{{ item.type }}</td>
          </tr>
          <tr :class="{ same: same.status }">
            <th scope="row">Status <small v-if="same.status">Same</small></th>
            <td v-for="{ item, state } in readings" :key="item.key">
              <ItemStatusLines v-if="state.length" :lines="state" :all="item.status" />
              <template v-else>No status shown</template>
            </td>
          </tr>
          <tr :class="{ same: same.location }">
            <th scope="row">Location <small v-if="same.location">Same</small></th>
            <td v-for="item in view.selected" :key="item.key">
              <template v-if="item.location.length">
                <span class="reference-place">
                  <WorldMark :place="controller.placeFace(placeOf(item))" :size="17" />
                  {{ placeOf(item) }}
                </span>
                <span>{{ beyond(item).join(' · ') }}</span>
              </template>
              <template v-else>No location shown</template>
            </td>
          </tr>
          <tr v-for="fact in facts" :key="fact.label" :class="{ same: fact.same }">
            <th scope="row">{{ fact.label }} <small v-if="fact.same">Same</small></th>
            <td v-for="reading in readings" :key="reading.item.key">
              <ItemStatusLines
                v-if="factOf(reading, fact.label).length"
                :lines="factOf(reading, fact.label)"
              />
              <template v-else>Not shown</template>
            </td>
          </tr>
          <tr v-for="note in notes" :key="note.label" :class="{ same: note.same }">
            <th scope="row">{{ note.label }} <small v-if="note.same">Same</small></th>
            <td v-for="item in view.selected" :key="item.key">
              {{ noteOf(item, note.label) || 'None' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
