<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { useScreenKeys } from '../screens/keys'
import StationMark from '../shell/StationMark.vue'
import CategoryBar from './CategoryBar.vue'
import GoodsCard from './GoodsCard.vue'
import KindIndex from './KindIndex.vue'
import {
  arranged,
  figure,
  found,
  kindsOf,
  markOf,
  ordered,
  typesOf,
  type MarketModel,
  type Order,
} from './model'

const props = defineProps<{ model: MarketModel }>()
const query = ref('')
const kind = ref('')
const order = ref<Order>('name')
const board = useTemplateRef<HTMLElement>('board')
const find = useTemplateRef<HTMLInputElement>('find')
const orders = [
  { id: 'name', name: 'A–Z' },
  { id: 'listed', name: 'Most listed' },
] as const

const categories = computed(() => arranged(props.model.categories))
const kinds = computed(() => kindsOf(props.model.goods))
/** The kind may be gone when the page changes. Then nothing is narrowed any more. */
const chosen = computed(() =>
  kinds.value.some(({ name }) => name === kind.value) ? kind.value : '',
)
const matching = computed(() => found(props.model.goods, query.value))
const left = computed(
  () => new Map(kindsOf(matching.value).map(({ name, listed }) => [name, listed])),
)
const total = computed(() => matching.value.reduce((sum, { listed }) => sum + listed, 0))
const shown = computed(() =>
  ordered(
    matching.value.filter((goods) => !chosen.value || goods.kind === chosen.value),
    order.value,
  ),
)
/** A handful of types needs no tools. */
const many = computed(() => props.model.goods.length > 6)
const narrowed = computed(() => !!query.value.trim() || !!chosen.value)

/** The list starts again at its top, so the first match is never above the window. */
function settle() {
  nextTick(() => {
    if ((board.value?.getBoundingClientRect().top ?? 0) < 0)
      board.value?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }).catch(reportError)
}
function choose(name: string) {
  kind.value = name
  settle()
}
function arrange(next: Order) {
  order.value = next
  settle()
}
function showAll() {
  query.value = ''
  kind.value = ''
  find.value?.focus()
  settle()
}
useScreenKeys((event) => {
  if (event.key !== 'Escape' || !narrowed.value) return
  if (query.value) query.value = ''
  else kind.value = ''
  settle()
  event.preventDefault()
})
</script>

<template>
  <div class="market">
    <CategoryBar :categories="categories" :current="model.current" />
    <div v-if="model.standing || model.bids || model.more" class="standing">
      <p v-if="model.standing">
        <UiIcon
          :class="{ warning: model.standing.warning }"
          :name="model.standing.warning ? 'warning' : 'bearing'"
          :size="18"
        /><span><b>{{ model.standing.text }}</b> {{ model.standing.terms }}</span>
      </p>
      <p v-if="model.bids">
        <UiIcon name="external" :size="18" /><span
          ><b>You have current bids.</b> See them on the original page.</span
        >
      </p>
      <p v-if="model.more">
        <UiIcon name="external" :size="18" /><span>The original page has more here.</span>
      </p>
    </div>
    <section ref="board" class="board" :class="{ plain: !many || kinds.length < 2 }">
      <header class="board-head">
        <div class="board-title">
          <h2>{{ model.heading }}</h2>
          <p v-if="model.goods.length" class="tally" role="status">
            {{ narrowed ? `${figure(shown.length)} of ` : '' }}{{ typesOf(model.goods.length) }}
          </p>
        </div>
        <div v-if="many" class="find">
          <label class="text-field"
            ><UiIcon name="search" :size="16" /><span class="spoken">Find a type or a kind</span
            ><input
              ref="find"
              v-model="query"
              type="search"
              autocomplete="off"
              :placeholder="kinds.length > 1 ? 'Name or kind' : 'Name'"
              @input="settle"
          /></label>
          <button v-if="query.trim()" class="key find-all" type="button" @click="showAll">
            Show all
          </button>
        </div>
        <div v-if="many" class="orders" role="group" aria-label="Order">
          <button
            v-for="{ id, name } in orders"
            :key="id"
            class="key"
            type="button"
            :aria-pressed="order === id"
            @click="arrange(id)"
          >
            {{ name }}
          </button>
        </div>
      </header>
      <KindIndex
        v-if="many && kinds.length > 1"
        :kinds="kinds"
        :left="left"
        :total="total"
        :chosen="chosen"
        @choose="choose"
      />
      <div class="stock">
        <p v-for="line in model.words" :key="line" class="stock-words">{{ line }}</p>
        <ul v-if="shown.length" class="goods">
          <GoodsCard v-for="goods in shown" :key="goods.key" :goods="goods" :query="query" />
        </ul>
        <p v-else-if="model.goods.length" class="stock-none">
          Nothing {{ chosen ? 'in ' + chosen : 'here' }} matches “{{ query.trim() }}”.
        </p>
        <div v-else class="stock-none">
          <StationMark
            class="stock-mark"
            :label="markOf(model.current || model.heading)"
            :size="64"
          />
          <p v-if="!model.words.length">No {{ model.heading.toLowerCase() }} are listed.</p>
        </div>
      </div>
    </section>
  </div>
</template>
