<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { ItemsController } from '../../integration/items'
import BearingSight from '../../ui/BearingSight.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ItemPortrait from './ItemPortrait.vue'
import ItemStatusLines from './ItemStatusLines.vue'
import type { Item } from './model'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const deck = ref<HTMLElement>()
const finder = ref<HTMLInputElement>()
const view = computed(() => props.controller.state.value)
const active = computed(() => view.value.active)
const searching = computed(() => !!view.value.query.trim())
const checkedMatches = computed(() => view.value.matches.filter((item) => item.selected).length)
const currentIndex = computed(() =>
  view.value.matches.findIndex((item) => item.key === active.value?.key),
)
const paging = computed(() => currentIndex.value >= 0 && view.value.matches.length > 1)
const pinned = computed(() => props.controller.pinned.value)
const inspecting = computed(() => !!active.value || view.value.comparing)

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
  if (inspecting.value) {
    props.controller.close()
  } else return
  event.preventDefault()
  event.stopPropagation()
}

// Scope Escape to these controls. Native editors elsewhere on the page handle their own keys.
watchEffect((cleanup) => {
  const element = deck.value
  element?.addEventListener('keydown', escape)
  const side = props.controller.detail
  side.addEventListener('keydown', escape)
  cleanup(() => {
    element?.removeEventListener('keydown', escape)
    side.removeEventListener('keydown', escape)
  })
})
</script>

<template>
  <div ref="deck" class="items-deck">
    <div v-show="!inspecting || pinned" class="item-query">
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
      <div v-if="view.items.length" class="filters">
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

    <Teleport v-if="inspecting" :to="controller.detail" :disabled="!pinned">
      <section
        class="item-inspection"
        :class="{ pinned }"
        :aria-label="view.comparing ? 'Compare selected items' : 'Item details'"
      >
        <div class="inspector-bar">
          <button class="quiet return-to-list" type="button" @click="controller.close">
            <UiIcon name="back" /> Back to items
          </button>
          <div v-if="paging" class="step-controls">
            <button
              type="button"
              class="icon-button"
              aria-label="Previous item"
              :disabled="currentIndex === 0"
              @click="open(view.matches[currentIndex - 1])"
            >
              <UiIcon name="left" />
            </button>
            <span>{{ currentIndex + 1 }} of {{ view.matches.length }}</span>
            <button
              type="button"
              class="icon-button"
              aria-label="Next item"
              :disabled="currentIndex === view.matches.length - 1"
              @click="open(view.matches[currentIndex + 1])"
            >
              <UiIcon name="right" />
            </button>
          </div>
        </div>
        <div v-if="active" class="item-detail">
          <div v-if="active.artwork" :key="active.key" class="artwork">
            <BearingSight />
            <ItemPortrait :item="active" :paint="controller.paint" />
          </div>
          <div class="item-identity" aria-live="polite">
            <h2 v-if="pinned">{{ active.name }}</h2>
            <h1 v-else>{{ active.name }}</h1>
            <p>{{ active.type }}</p>
            <span
              v-if="active.selected || view.selected.length"
              class="ship-status"
              :class="{ unmarked: !active.selected }"
            >
              <UiIcon v-if="active.selected" name="check" />
              {{ active.selected ? 'Selected on this page' : 'Not selected for actions' }}
            </span>
          </div>
          <dl v-if="active.location.length || active.status.length">
            <div v-if="active.location.length">
              <dt>Location</dt>
              <dd>{{ active.location.join('\n') }}</dd>
            </div>
            <div v-if="active.status.length">
              <dt>Status</dt>
              <dd><ItemStatusLines :lines="active.status" /></dd>
            </div>
          </dl>
        </div>

        <table v-else class="item-compare">
          <caption>
            <h1>{{ view.selected.length }} selected on this page</h1>
          </caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Location</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in view.selected" :key="item.key">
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
              <td>{{ item.location.join('\n') }}</td>
              <td><ItemStatusLines :lines="item.status" /></td>
            </tr>
          </tbody>
        </table>
        <div v-if="tools || !pinned" class="inspection-actions">
          <button v-if="!pinned" type="button" class="quiet" @click="controller.close">
            Close details
          </button>
          <button
            v-if="tools"
            type="button"
            class="secondary"
            :class="{ 'log-action': pinned }"
            :aria-busy="opening"
            @click="$emit('log', $event)"
          >
            <UiIcon name="log" /> Open Captain’s Log <UiIcon name="external" :size="16" />
          </button>
        </div>
      </section>
    </Teleport>
  </div>
</template>
