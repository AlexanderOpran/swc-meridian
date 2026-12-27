<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { ItemsController } from '../../integration/items'
import ItemReading from './ItemReading.vue'
import PlaceIndex from './PlaceIndex.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ItemPortrait from './ItemPortrait.vue'
import ItemStatusLines from './ItemStatusLines.vue'
import type { Item } from './model'
import { locations, needsAttention } from './locations'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const deck = ref<HTMLElement>()
const finder = ref<HTMLInputElement>()
const view = computed(() => props.controller.state.value)
const grouped = computed(() => props.controller.grouped.value)
const places = computed(() => locations(view.value.items))
const warnings = computed(() => view.value.items.filter(needsAttention))

function reviewWarnings(event: MouseEvent) {
  const first = warnings.value[0]
  if (!first || !(event.currentTarget instanceof HTMLElement)) return
  props.controller.inspect({ kind: 'item', key: first.key, warnings: true }, event.currentTarget)
}

const searching = computed(() => !!view.value.query.trim())
const checkedMatches = computed(() => view.value.matches.filter((item) => item.selected).length)
function find(event: Event) {
  if (event.target instanceof HTMLInputElement) props.controller.search(event.target.value)
}

function open(item: Item | undefined, opener?: HTMLInputElement) {
  if (item) props.controller.inspect({ kind: 'item', key: item.key }, opener)
}

function compare(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) {
    props.controller.inspect({ kind: 'comparison' }, event.currentTarget)
  }
}

function escape(event: KeyboardEvent) {
  if (event.defaultPrevented || event.key !== 'Escape') return
  if (event.target === finder.value && searching.value) return
  if (!view.value.comparing) return
  props.controller.close()
  event.preventDefault()
  event.stopPropagation()
}

// Scope Escape to these controls. Native editors elsewhere on the page handle their own keys.
watchEffect((cleanup) => {
  const element = deck.value
  element?.addEventListener('keydown', escape)
  cleanup(() => {
    element?.removeEventListener('keydown', escape)
  })
})
</script>

<template>
  <div ref="deck" class="items-deck">
    <div v-show="!view.comparing" class="item-query">
      <span
        v-if="view.selected.length"
        :key="view.selected.length"
        aria-hidden="true"
        class="transit"
      ></span>
      <div class="items-summary">
        <h1>Items</h1>
        <div v-if="view.items.length || view.hiddenChecks" class="counts" role="status">
          <span>{{ view.items.length }} shown</span>
          <span v-if="view.selected.length" :key="view.selected.length"
            >{{ view.selected.length }} selected here</span
          >
          <span v-if="view.hiddenChecks" class="hidden-checks"
            >{{ view.hiddenChecks }} checked in hidden rows</span
          >
        </div>
        <button
          v-if="warnings.length"
          type="button"
          class="review-warnings"
          aria-haspopup="dialog"
          title="Review items with warnings"
          @click="reviewWarnings"
        >
          <UiIcon name="warning" :size="17" /> {{ warnings.length }} with warnings
          <UiIcon name="right" :size="14" />
        </button>
      </div>
      <div v-if="view.items.length" class="item-commands">
        <div class="filters">
          <label class="text-field">
            <UiIcon name="search" />
            <input
              ref="finder"
              type="search"
              aria-label="Find an item"
              placeholder="Find an item"
              :value="view.query"
              @input="find"
              @keydown.enter.prevent.stop="open(view.matches[0], finder)"
            />
          </label>
          <button
            v-if="view.selected.length > 1"
            type="button"
            class="secondary compare"
            :aria-label="'Compare ' + view.selected.length + ' selected here'"
            @click="compare"
          >
            <UiIcon name="compare" /> <span
              >Compare {{ view.selected.length
              }}<span class="compare-scope"> selected here</span></span
            >
          </button>
        </div>
        <div v-if="controller.canGroup" class="shelf-tools">
          <PlaceIndex
            v-if="grouped && places.length > 1"
            :places="places"
            :face="controller.placeFace"
            @jump="controller.jump"
          />
          <div class="shelf-switch" role="group" aria-label="Item layout">
            <button
              type="button"
              :aria-pressed="grouped"
              title="Group equipment by location"
              @click="controller.layout(true)"
            >
              <UiIcon name="inventory" :size="18" /> By location
            </button>
            <button
              type="button"
              :aria-pressed="!grouped"
              title="Show the game’s inventory order"
              @click="controller.layout(false)"
            >
              <UiIcon name="manifest" :size="18" /> List
            </button>
          </div>
        </div>
      </div>
      <p v-if="searching && view.items.length" class="item-hint" role="status">
        <span>
          {{
            view.matches.length ? view.matches.length + ' highlighted.' : 'No matches on this page.'
          }}
          <template v-if="view.selected.length">
            {{ checkedMatches }} of {{ view.selected.length }} checked here
            {{ checkedMatches === 1 ? 'matches' : 'match' }}.
          </template>
          <template v-if="view.matches.length"> Press Enter to inspect the first match.</template>
        </span>
        <button
          type="button"
          class="quiet"
          @click="
            controller.search('');
            finder?.focus()
          "
        >
          Clear search
        </button>
      </p>
    </div>

    <Teleport :to="controller.detail">
      <ItemReading
        :controller="controller"
        :tools="tools"
        :opening="opening"
        @log="$emit('log', $event)"
      />
    </Teleport>
    <section
      v-if="view.comparing"
      class="item-inspection comparing"
      aria-label="Compare selected items"
    >
      <div class="inspector-bar">
        <button class="quiet return-to-list" type="button" @click="controller.close()">
          <UiIcon name="back" /> Back to items
        </button>
        <h1 id="comparison-heading">Comparing {{ view.selected.length }} visible items</h1>
        <span v-if="view.hiddenChecks" class="comparison-note" role="status">
          <UiIcon name="warning" :size="16" /> {{ view.hiddenChecks }} more checked in hidden rows
        </span>
      </div>
      <table class="item-compare" aria-labelledby="comparison-heading">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Location</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in view.selected"
            :key="item.key"
            :class="{ attention: needsAttention(item) }"
          >
            <th scope="row">
              <div class="item-reference">
                <ItemPortrait
                  v-if="item.artwork"
                  :item="item"
                  :paint="controller.paint"
                  thumbnail
                />
                <span>{{ item.name }}<small>{{ item.type }}</small></span>
              </div>
            </th>
            <td>
              <span class="comparison-field" aria-hidden="true">
                <UiIcon name="places" :size="17" /> Location
              </span>
              <span>{{ item.location.join('\n') || 'No location shown' }}</span>
            </td>
            <td>
              <span class="comparison-field" aria-hidden="true">
                <UiIcon name="bearing" :size="17" /> Status
              </span>
              <ItemStatusLines v-if="item.status.length" :lines="item.status" />
              <span v-else>No status shown</span>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="inspection-actions">
        <button type="button" class="quiet" @click="controller.close()">Close details</button>
        <button
          v-if="tools"
          type="button"
          class="secondary"
          :aria-busy="opening"
          @click="$emit('log', $event)"
        >
          <UiIcon name="log" /> Open Captain’s Log <UiIcon name="external" :size="16" />
        </button>
      </div>
    </section>
  </div>
</template>
