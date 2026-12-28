<script setup lang="ts" generic="T extends Entry">
import { computed, useTemplateRef } from 'vue'
import UiIcon from '../../../ui/UiIcon.vue'
import LedgerMark from './LedgerMark.vue'
import { article, count, whereabouts, type Entry, type Fact, type Noun, type View } from './model'

// The order is the same in every toolbar: count, search, filters, grouping, columns, selection.
const props = defineProps<{
  all: readonly T[]
  shown: readonly T[]
  facts: readonly Fact<T>[]
  on: readonly string[]
  query: string
  noun: Noun
  views: readonly View<T>[]
  view: string
  /** How many are checked, including those that a filter hides. */
  picked: number
  /** The page's own controls that check many at once. */
  sets: readonly { readonly label: string; readonly choose: () => void }[]
  /** The game splits the list, and this page holds only a part of it. */
  partly: boolean
  grouped: boolean
}>()
const emit = defineEmits<{
  toggle: [id: string]
  query: [words: string]
  reset: []
  view: [id: string]
  group: [on: boolean]
}>()
const search = useTemplateRef<HTMLInputElement>('search')
const choices = computed(() =>
  props.facts.map((fact) => ({
    ...fact,
    amount: props.all.filter(fact.test).length,
    pressed: props.on.includes(fact.id),
  })),
)
const find = computed(() => `Find ${article(props.noun.one)} ${props.noun.one}`)
const narrowed = computed(() => props.on.length > 0 || props.query.trim() !== '')
/** The page checks every entry, including those that a filter hides here. */
const whole = computed(() => props.shown.length === props.all.length)

const late = 'Show all first. It also takes what the filter hides'

function type(event: Event) {
  if (event.target instanceof HTMLInputElement) emit('query', event.target.value)
}
function take(event: Event) {
  const { target } = event
  if (!(target instanceof HTMLSelectElement)) return
  props.sets[Number(target.value)]?.choose()
  target.value = ''
}
function reset() {
  emit('reset')
  search.value?.focus()
}
</script>

<template>
  <div class="tools">
    <div class="tools-row">
      <div class="count">
        <p class="count-all">{{ count(all.length, noun) }}</p>
        <p class="count-shown">
          <span role="status">{{
            narrowed
              ? `${shown.length} of ${all.length} shown`
              : partly
                ? 'on this page'
                : whereabouts(all)
          }}</span>
          <button v-if="narrowed" class="reset key" type="button" @click="reset">Show all</button>
        </p>
      </div>
      <label class="text-field find" title="Name, class, place or person"
        ><UiIcon name="search" :size="16" /><span class="spoken">{{ find }}</span
        ><input
          ref="search"
          type="search"
          autocomplete="off"
          :value="query"
          :placeholder="find"
          @input="type"
      /></label>
      <div v-if="choices.length" class="facts" role="group" aria-label="Show only">
        <button
          v-for="fact in choices"
          :key="fact.id"
          class="fact key"
          :class="{ warns: fact.icon === 'warning' && fact.amount && !fact.pressed }"
          type="button"
          :title="'Show only what is ' + fact.phrase"
          :aria-pressed="fact.pressed"
          :disabled="!fact.amount && !fact.pressed"
          @click="emit('toggle', fact.id)"
        >
          <LedgerMark :name="fact.icon" :size="16" />{{ fact.name }} <b>{{ fact.amount }}</b>
        </button>
      </div>
      <button
        class="group"
        type="button"
        :title="`Keep the ${noun.many} at one place together. Off, they stand in the game's own order`"
        :aria-pressed="grouped"
        @click="emit('group', !grouped)"
      >
        By place<span class="slot" aria-hidden="true"></span>
      </button>
      <fieldset class="views">
        <legend class="spoken">Columns</legend>
        <label
          v-for="(option, index) in views"
          :key="option.id"
          class="view"
          :title="`Press ${index + 1} in the list`"
        >
          <input
            class="view-choice"
            type="radio"
            name="ledger-view"
            :value="option.id"
            :checked="option.id === view"
            @change="emit('view', option.id)"
          />
          <span>{{ option.name }}</span>
        </label>
      </fieldset>
      <button
        v-if="sets.length === 1 && sets[0]"
        class="take-all key"
        type="button"
        :title="whole ? undefined : late"
        :disabled="!whole || picked === all.length"
        @click="sets[0].choose()"
      >
        Select all
      </button>
      <label v-else-if="sets.length" class="take-all take-set" :title="whole ? undefined : late">
        <span class="spoken">Select</span>
        <select class="key" :disabled="!whole" @change="take">
          <option value="">Select</option>
          <option v-for="(set, index) in sets" :key="set.label" :value="index">
            {{ set.label }}
          </option>
        </select>
        <UiIcon name="down" :size="14" />
      </label>
    </div>
  </div>
</template>
