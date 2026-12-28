<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { allShips, type Filters, type ShipView } from './model'

const props = defineProps<{ view: ShipView }>()
const emit = defineEmits<{ filter: [value: Filters] }>()
const narrowed = computed(
  () => !!(props.view.filters.query || props.view.filters.status || props.view.filters.compare),
)
const priorFilters = shallowRef<Filters>(allShips)
const compareLabel = computed(() => {
  if (!props.view.filters.compare) return narrowed.value ? 'Compare selected' : 'Compare'
  return priorFilters.value.query || priorFilters.value.status ? 'Back to results' : 'Show all'
})

// A comparison also includes selected ships outside the results, so it clears the search and brings
// it back afterwards.
function toggleComparison() {
  if (props.view.filters.compare) {
    emit('filter', priorFilters.value)
  } else {
    priorFilters.value = props.view.filters
    emit('filter', { ...allShips, compare: true })
  }
}

// Deselecting the last ship on the page also ends the comparison.
watch(
  () => props.view.filters.compare,
  (comparing, previous) => {
    if (!previous || comparing) return
    if (!props.view.selected) emit('filter', priorFilters.value)
    priorFilters.value = allShips
  },
)

function query(event: Event) {
  if (event.target instanceof HTMLInputElement)
    emit('filter', { ...props.view.filters, query: event.target.value })
}

function status(event: Event) {
  if (event.target instanceof HTMLSelectElement)
    emit('filter', { ...props.view.filters, status: event.target.value })
}
</script>

<template>
  <div class="inventory-tools">
    <div class="counts" role="status">
      <span
        >{{ narrowed ? view.visible.length + ' of ' : '' }}{{ view.ships.length }}
        {{ view.ships.length === 1 ? 'ship' : 'ships' }}</span
      >
      <span v-if="view.selected" :key="view.selected"
        >{{ view.selected }} selected<span v-if="view.concealedSelections">
          ({{ view.concealedSelections }} hidden)</span
        ></span
      >
    </div>
    <div v-if="view.ships.length" class="filters">
      <label class="text-field">
        <UiIcon name="search" />
        <input
          type="search"
          :value="view.filters.query"
          :aria-label="view.filters.compare ? 'Find a selected ship' : 'Find a ship'"
          :placeholder="view.filters.compare ? 'Find selected' : 'Find a ship'"
          @input="query"
        />
      </label>
      <label class="filter-field">
        <UiIcon name="filter" />
        <select :value="view.filters.status" aria-label="Filter by status" @change="status">
          <option value="">All statuses</option>
          <option v-for="name in view.statuses" :key="name" :value="name">{{ name }}</option>
        </select>
        <UiIcon name="down" :size="16" />
      </label>
      <button
        v-if="view.selected > 1 || view.filters.compare"
        type="button"
        class="secondary compare"
        :aria-pressed="view.filters.compare"
        @click="toggleComparison"
      >
        <UiIcon :name="view.filters.compare ? 'back' : 'compare'" />{{ compareLabel }}
      </button>
    </div>
  </div>
  <div v-if="!view.visible.length" class="empty-ships">
    <p>{{ view.ships.length ? 'No ships match these filters.' : 'No ships in this inventory.' }}</p>
    <button
      v-if="narrowed"
      class="secondary"
      type="button"
      @click="emit('filter', { ...allShips, compare: view.filters.compare })"
    >
      Clear filters
    </button>
  </div>
</template>
