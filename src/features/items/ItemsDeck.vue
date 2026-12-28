<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { ItemsController } from '../../integration/items'
import ItemReading from './ItemReading.vue'
import ItemTools from './ItemTools.vue'
import ItemTray from './ItemTray.vue'
import PlaceIndex from './PlaceIndex.vue'
import WorldMark from './WorldMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
import { locations, needsAttention } from './locations'
import type { Item } from './model'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const finder = ref<HTMLInputElement>()
const following = useTemplateRef<HTMLButtonElement>('following')
const view = computed(() => props.controller.state.value)
const grouped = computed(() => props.controller.grouped.value)
const places = computed(() => locations(view.value.items))
const warnings = computed(() => view.value.items.filter(needsAttention))
const picking = computed(() => !!view.value.query.trim() || view.value.spot !== null)
const total = computed(() => view.value.selected.length + view.value.hiddenChecks)

const tally = computed(() =>
  [
    total.value ? total.value + ' checked.' : '',
    view.value.hiddenChecks ? view.value.hiddenChecks + ' of them out of view.' : '',
  ]
    .join(' ')
    .trim(),
)

/** Warnings and search results are walked the same way, one card at a time. */
const course = computed(() =>
  view.value.reviewingWarnings ? warnings.value : picking.value ? view.value.matches : [],
)
const step = computed(() => course.value.findIndex((item) => item.key === view.value.active?.key))

/** Where the matches are. The nearest answer to a search is often a place. */
const whereabouts = computed(() => {
  const found = locations(view.value.matches)
  const named = found.slice(0, 3).map(({ label, keys }) => {
    const place = label || 'Location unavailable'
    return found.length > 1 ? place + ' ' + keys.length : 'In ' + place
  })
  return named.join(' · ') + (found.length > 3 ? ' and ' + (found.length - 3) + ' more' : '')
})
const checkedMatches = computed(() => view.value.matches.filter((item) => item.selected).length)

const found = computed(() => {
  if (!picking.value) return ''
  const n = view.value.matches.length
  if (!view.value.reviewingWarnings && step.value >= 0 && n > 1) return step.value + 1 + ' of ' + n
  return n + (view.value.spot === null ? ' found' : n === 1 ? ' item' : ' items')
})

const reading = computed(() => {
  const item = view.value.active
  if (!item || step.value < 0) return ''
  const alerts = item.status.filter((line) => line.warning).map((line) => 'Warning. ' + line.text)
  return [step.value + 1 + ' of ' + course.value.length, item.name, item.type, ...alerts].join('. ')
})

function open(item: Item | undefined, opener?: HTMLElement) {
  if (!item) return
  props.controller.inspect(
    { kind: 'item', key: item.key, warnings: view.value.reviewingWarnings },
    opener,
  )
}

async function reviewWarnings(event: MouseEvent) {
  const first = warnings.value[0]
  if (!first || !(event.currentTarget instanceof HTMLElement)) return
  props.controller.inspect({ kind: 'item', key: first.key, warnings: true }, event.currentTarget)
  await nextTick()
  // The step to the next warning stands where this button's arrow was.
  following.value?.focus({ preventScroll: true })
}

function turn(delta: number) {
  open(course.value[step.value + delta])
}

function walk(event: KeyboardEvent) {
  const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  if (!delta || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  event.stopPropagation()
  turn(delta)
}

/** From the last step, Tab enters the reading that belongs to it. */
function enterReading(event: KeyboardEvent) {
  const back = props.controller.detail.querySelector<HTMLElement>('.return-to-list')
  if (event.shiftKey || !back) return
  event.preventDefault()
  back.focus({ preventScroll: true })
}

function find(event: Event) {
  if (event.target instanceof HTMLInputElement) props.controller.search(event.target.value)
}

/** Enter walks through the matches, as it does in any page search. */
function enter(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  seek(event)
}

function seek(event: KeyboardEvent | MouseEvent) {
  const { matches } = view.value
  if (!matches.length) return
  if (step.value < 0) {
    open(matches[0], finder.value)
    return
  }
  const next = (step.value + (event.shiftKey ? -1 : 1) + matches.length) % matches.length
  open(matches[next])
}

/** Escape closes the reading first and keeps the search. The next one clears it. */
function retreat(event: KeyboardEvent) {
  if (event.isComposing) return
  if (view.value.active) props.controller.close()
  else if (picking.value) props.controller.search('')
  else return
  event.preventDefault()
  event.stopPropagation()
}

function dropPlace(event: KeyboardEvent) {
  if (view.value.spot === null || view.value.query) return
  event.preventDefault()
  props.controller.search('')
}

function clear() {
  props.controller.search('')
  finder.value?.focus()
}
</script>

<template>
  <div class="items-deck">
    <div class="item-query" :class="{ picking }">
      <div class="items-summary">
        <h1>Items</h1>
        <p v-if="view.items.length || total" class="shown" role="status">
          <span class="count"
            >{{ view.items.length }}<span :class="{ spoken: !view.filter }"> shown</span></span
          >
        </p>
        <!-- A list that is not whole says so, and the way out of it is in the same place. -->
        <button
          v-if="view.filter"
          type="button"
          class="key filtered"
          title="Change the filter"
          @click="controller.openFilter()"
        >
          <UiIcon name="filter" :size="15" /><span class="spoken">Filter: </span
          ><span class="filter-name">{{ view.filter }}</span>
        </button>
        <!-- The tray appears with the first check. A live region has to exist before that. -->
        <p class="spoken" role="status">{{ tally }}</p>
        <p class="spoken" role="status">{{ reading }}</p>
        <div v-if="warnings.length" class="warning-review">
          <button
            v-show="!view.reviewingWarnings"
            type="button"
            class="review-warnings key alarm"
            aria-haspopup="dialog"
            title="Review items with warnings"
            @click="reviewWarnings"
          >
            <UiIcon name="warning" :size="16" />
            <span>{{ warnings.length }}<span class="words"> with warnings</span></span>
            <UiIcon name="right" :size="15" />
          </button>
          <div
            v-if="view.reviewingWarnings"
            class="warning-steps"
            role="group"
            aria-label="Items with warnings"
          >
            <button
              type="button"
              aria-label="Previous warning"
              title="Previous warning (Left arrow)"
              :aria-disabled="step === 0"
              @click="turn(-1)"
              @keydown="walk"
            >
              <UiIcon name="left" :size="15" />
            </button>
            <span><UiIcon name="warning" :size="16" />{{ step + 1 }} of {{ warnings.length }}</span>
            <button
              ref="following"
              type="button"
              aria-label="Next warning"
              title="Next warning (Right arrow)"
              :aria-disabled="step === warnings.length - 1"
              @click="turn(1)"
              @keydown="walk"
              @keydown.tab="enterReading"
            >
              <UiIcon name="right" :size="15" />
            </button>
          </div>
        </div>
      </div>

      <p v-if="view.items.length" class="answer" role="status">
        <template v-if="picking">
          <span class="spoken">{{ found }}</span>
          <strong>{{ view.matches.length ? whereabouts : 'No matches on this page' }}</strong>
          <span v-if="view.selected.length && view.matches.length">
            {{ checkedMatches }} of {{ view.selected.length }} selected
            {{ checkedMatches === 1 ? 'matches' : 'match' }}
          </span>
        </template>
      </p>

      <div
        v-if="controller.recall.value"
        class="recall"
        :style="{ '--m-over-dock': controller.edge.value.bottom + 'px' }"
      >
        <button
          type="button"
          class="key go-back"
          aria-keyshortcuts="Escape"
          @click="controller.goBack()"
        >
          <UiIcon name="back" :size="17" />
          <span>Return to {{ controller.recall.value }}</span>
          <kbd aria-hidden="true">Esc</kbd>
        </button>
        <button
          type="button"
          class="key icon-button"
          aria-label="Stay here"
          title="Stay here"
          @click="controller.stayHere()"
        >
          <UiIcon name="close" :size="15" />
        </button>
      </div>

      <div v-if="view.items.length" class="item-commands">
        <label class="text-field" :class="{ spotted: view.spot !== null }">
          <UiIcon name="search" />
          <span v-if="view.spot !== null" class="spot">
            <WorldMark :place="controller.placeFace(view.spot)" :size="17" />
            <span>{{ view.spot || 'Location unavailable' }}</span>
          </span>
          <input
            ref="finder"
            type="search"
            data-meridian-finder=""
            enterkeyhint="next"
            aria-label="Find an item"
            :placeholder="view.spot === null ? 'Find an item' : ''"
            title="Enter opens the next match"
            :value="view.query"
            @input="find"
            @keydown.enter="enter"
            @keydown.esc="retreat"
            @keydown.backspace="dropPlace"
          />
          <button
            v-if="picking"
            type="button"
            class="found"
            :aria-disabled="!view.matches.length"
            :aria-label="found + '. Open the next match'"
            title="Open the next match (Enter)"
            @click="seek"
          >
            {{ found }}<UiIcon v-if="view.matches.length" name="down" :size="15" />
          </button>
          <button
            v-if="picking"
            type="button"
            class="clear-search"
            aria-label="Clear search"
            title="Clear search"
            @click="clear"
          >
            <UiIcon name="close" :size="15" />
          </button>
        </label>
        <button
          type="button"
          class="key tools-key"
          aria-label="Filter, sort and select"
          title="Filter, sort and select"
          :aria-expanded="!controller.folded.value"
          :class="{ on: view.filter }"
          @click="controller.foldTools(!controller.folded.value)"
        >
          <UiIcon name="tools" :size="19" />
        </button>
        <template v-if="controller.canGroup">
          <PlaceIndex
            v-if="places.length > 1"
            :places="places"
            :face="controller.placeFace"
            :here="controller.here"
            :mapped="grouped"
            @jump="controller.jump"
          />
          <div class="shelf-switch" role="group" aria-label="Item layout">
            <button
              type="button"
              class="key"
              :aria-pressed="grouped"
              title="Group equipment by location"
              @click="controller.layout(true)"
            >
              <UiIcon name="stow" :size="17" /> <span>By location</span>
            </button>
            <button
              type="button"
              class="key"
              :aria-pressed="!grouped"
              title="Show the game’s inventory order"
              @click="controller.layout(false)"
            >
              <UiIcon name="manifest" :size="17" /> <span>List</span>
            </button>
          </div>
        </template>
      </div>
    </div>

    <Teleport v-if="controller.kit.value" :to="controller.bar">
      <ItemTools
        :kit="controller.kit.value"
        :filter="view.filter"
        :empty="!view.items.length && !total && !controller.notice.value.text"
      />
    </Teleport>
    <Teleport :to="controller.detail">
      <ItemReading
        :controller="controller"
        :tools="tools"
        :opening="opening"
        @log="$emit('log', $event)"
      />
    </Teleport>
    <Teleport :to="controller.tray">
      <ItemTray
        :controller="controller"
        :tools="tools"
        :opening="opening"
        @log="$emit('log', $event)"
      />
    </Teleport>
  </div>
</template>
