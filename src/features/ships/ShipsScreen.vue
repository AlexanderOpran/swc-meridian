<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { emblem } from '../items/worlds'
import EmptyView from '../screens/EmptyView.vue'
import { useScreenKeys } from '../screens/keys'
import { kept } from './kept'
import LedgerBoard from './ledger/LedgerBoard.vue'
import LedgerDock from './ledger/LedgerDock.vue'
import LedgerTools from './ledger/LedgerTools.vue'
import { count, narrow, nothing, quays, row, titled } from './ledger/model'
import { factsOf, viewsOf, type Ship, type ShipsModel } from './model'
import ShipCard from './ShipCard.vue'
import ShipReading from './ShipReading.vue'

const props = defineProps<{ model: ShipsModel }>()
const root = useTemplateRef<HTMLElement>('root')
const foot = useTemplateRef<HTMLElement>('foot')
const panel = useTemplateRef<{ hovered: () => boolean }>('panel')
const board = useTemplateRef<{
  focus: (key?: number | null, stop?: string) => void
  reveal: (key: number) => void
  rowOf: (key: number) => HTMLElement | null | undefined
}>('board')

// A look at the original page unmounts this screen, so its state starts from what was kept.
const view = ref(kept.view)
const grouped = ref(kept.grouped)
const on = ref<readonly string[]>(kept.on)
const query = ref(kept.query)
const pinned = ref<number | null>(
  props.model.ships.find((ship) => ship.key === kept.pinned?.key && ship.name === kept.pinned.name)
    ?.key ?? null,
)

/** Up to three ships get a full card each. A list would leave most of the page empty. */
const few = computed(() => props.model.ships.length <= 3 && !props.model.pages.length)
const views = computed(() => viewsOf(grouped.value, props.model.ships))
const facts = computed(() => factsOf(props.model.ships))
const active = computed(() => facts.value.filter((fact) => on.value.includes(fact.id)))
const shown = computed(() =>
  few.value ? props.model.ships : narrow(props.model.ships, active.value, query.value),
)
const berths = computed(() =>
  grouped.value ? quays(props.model.ships, shown.value) : row(props.model.ships, shown.value),
)

const faces = computed(() => {
  const places = new Map<string, number>()
  for (const { place } of props.model.ships) {
    const name = place.at(-1)
    if (name && !places.has(name)) places.set(name, emblem(name, new Set(places.values())))
  }
  return places
})
const face = (place: string) => faces.value.get(place) ?? 0

// The checks live on the original page. Raising this counter makes Vue read them again.
const pulse = ref(0)
const checked = computed(
  () =>
    new Set(
      pulse.value < 0 ? [] : props.model.ships.filter((s) => s.check?.on()).map((s) => s.key),
    ),
)
const picked = computed(() => props.model.ships.filter((ship) => checked.value.has(ship.key)))

// The reading closes when a filter hides its row.
const peeked = ref<number | null>(null)
const inList = (key: number | null) => shown.value.find((ship) => ship.key === key)
const held = computed(() => inList(pinned.value))
const reading = computed(() => held.value ?? inList(peeked.value))
const anchor = shallowRef<HTMLElement | null>(null)
watch(
  [() => reading.value?.key, berths],
  ([key]) => {
    anchor.value =
      key === undefined
        ? null
        : (board.value?.rowOf(key)?.querySelector<HTMLElement>('.row-open') ?? null)
  },
  { flush: 'post' },
)
watch(held, (ship) => {
  if (!ship) pinned.value = null
})

/** The row of a reading that was just closed. It opens again only after the pointer or focus left. */
let hushed: number | null = null
function peek(ship: Ship) {
  if (held.value || hushed === ship.key) return
  hushed = null
  peeked.value = ship.key
}
function leave(ship: Ship) {
  if (hushed === ship.key) hushed = null
  if (peeked.value === ship.key && !panel.value?.hovered()) peeked.value = null
}
function pin(ship: Ship) {
  if (pinned.value === ship.key) return close()
  peeked.value = null
  pinned.value = ship.key
  keepInView(ship.key)
}
function close() {
  const key = pinned.value
  hushed = key ?? peeked.value
  peeked.value = pinned.value = null
  if (key !== null) board.value?.focus(key)
}
function check(ship: Ship) {
  ship.check?.press()
  pulse.value++
  if (ship.check?.on()) keepInView(ship.key)
}
/** Deselects one ship. The last one closes the dock, so focus goes back to its row. */
function drop(ship: Ship) {
  if (!ship.check?.on()) return
  ship.check.press()
  pulse.value++
  if (picked.value.length) return
  if (few.value) cardOf(ship)?.querySelector('input')?.focus()
  else board.value?.focus(ship.key, 'check')
}
const cardOf = ({ key }: Ship) => root.value?.querySelector<HTMLElement>(`[data-ship="${key}"]`)
/** The dock and the sheet cover the lower rows, so the row that opened them scrolls into view. */
function keepInView(key: number) {
  nextTick()
    .then(() => {
      measure()
      board.value?.reveal(key)
    })
    .catch(reportError)
}
function toggle(id: string) {
  on.value = on.value.includes(id) ? on.value.filter((other) => other !== id) : [...on.value, id]
}
function showAll() {
  on.value = []
  query.value = ''
}
function locate(ship: Ship) {
  if (few.value) {
    cardOf(ship)?.querySelector('input')?.focus()
    return
  }
  if (!shown.value.includes(ship)) showAll()
  board.value?.focus(ship.key)
}

const sheet = ref(0)
function measure() {
  const node = root.value
  if (!node) return
  const dock = foot.value?.offsetHeight ?? 0
  node.style.setProperty('--foot', `${dock}px`)
  node.style.setProperty('--sheet', `${window.innerWidth <= 600 ? sheet.value : 0}px`)
  // `floatBeside` reads this to keep a reading clear of the dock.
  document.documentElement.dataset.meridianDock = String(dock)
  const row = node.querySelector<HTMLElement>('[data-row]')
  const cells = row?.querySelectorAll<HTMLElement>('.cell') ?? []
  const first = [...cells].find((cell) => cell.clientWidth)
  if (!row || !first) return
  const { left, right, width } = row.getBoundingClientRect()
  const stacked = getComputedStyle(row).getPropertyValue('--two-lines')
  const free = stacked ? width : right - Math.max(left, first.getBoundingClientRect().left)
  node.style.setProperty('--reading', `${Math.min(740, Math.max(free, 440))}px`)
}
function resize(height: number) {
  if (height === sheet.value) return
  sheet.value = height
  measure()
  if (pinned.value !== null && window.innerWidth <= 600) board.value?.reveal(pinned.value)
}

useScreenKeys((event) => {
  if (event.key !== 'Escape') return
  const [target] = event.composedPath()
  const element = target instanceof Element ? target : null
  if (element?.closest('.dock')) return
  const field = target instanceof HTMLInputElement && target.type === 'search'
  if (peeked.value !== null && !held.value) close()
  else if (query.value && field) query.value = ''
  else if (held.value) close()
  else if (query.value) query.value = ''
  else if (on.value.length) on.value = []
  else return
  event.preventDefault()
})

let unwatch: (() => void) | undefined
let sizes: ResizeObserver | undefined
onMounted(() => {
  unwatch = props.model.watch(() => pulse.value++)
  measure()
  if (held.value) anchor.value = board.value?.rowOf(held.value.key)?.querySelector('button') ?? null
  if (typeof ResizeObserver === 'undefined') return
  sizes = new ResizeObserver(measure)
  for (const part of [root.value, foot.value]) if (part) sizes.observe(part)
})
onBeforeUnmount(() => {
  delete document.documentElement.dataset.meridianDock
  unwatch?.()
  sizes?.disconnect()
})

watch([view, grouped, on, query, held], () => {
  Object.assign(kept, {
    view: view.value,
    grouped: grouped.value,
    on: on.value,
    query: query.value,
    pinned: held.value ? { key: held.value.key, name: held.value.name } : null,
  })
})

// An answer of the page can remove or disable the control that had the focus.
watch(
  () => props.model,
  () => {
    pulse.value++
    const tree = root.value?.getRootNode()
    const before =
      tree instanceof ShadowRoot || tree instanceof Document ? tree.activeElement : null
    if (!before || !root.value?.contains(before)) return
    nextTick()
      .then(() => {
        const now =
          tree instanceof ShadowRoot || tree instanceof Document ? tree.activeElement : null
        if (now && now !== before && root.value?.contains(now)) return
        if (!before.isConnected || before.matches(':disabled')) board.value?.focus(pinned.value)
      })
      .catch(reportError)
  },
)

const silenced = ref('')
const answer = computed(() =>
  props.model.notice && props.model.notice.text !== silenced.value ? props.model.notice : null,
)
watch(
  () => props.model.notice?.text,
  () => (silenced.value = ''),
)
</script>

<template>
  <div ref="root" class="ledger">
    <p v-if="model.filter" class="narrowed">
      <UiIcon name="filter" :size="16" />{{ model.filter }}
    </p>
    <div v-if="few && model.ships.length" class="cards">
      <ShipCard
        v-for="ship in model.ships"
        :key="ship.key"
        :ship="ship"
        :face="face(ship.place.at(-1) ?? '')"
        :alone="model.ships.length === 1"
        :checked="checked.has(ship.key)"
        @check="check(ship)"
      />
    </div>
    <template v-else-if="model.ships.length">
      <LedgerTools
        :all="model.ships"
        :shown="shown"
        :facts="facts"
        :on="on"
        :query="query"
        :noun="model.noun"
        :views="views"
        :view="view"
        :picked="picked.length"
        :sets="model.sets"
        :partly="model.pages.length > 0"
        :grouped="grouped"
        @toggle="toggle"
        @query="query = $event"
        @reset="showAll"
        @view="view = $event"
        @group="grouped = $event"
      />
      <LedgerBoard
        ref="board"
        :label="grouped ? model.title + ' by place' : model.title"
        :subject="titled(model.noun.one)"
        :views="views"
        :view="view"
        :quays="berths"
        :grouped="grouped"
        :face="face"
        :pinned="held?.key ?? null"
        :shown="reading?.key ?? null"
        :checked="checked"
        @view="view = $event"
        @pin="pin"
        @check="check"
        @peek="peek"
        @leave="leave"
      >
        <template #empty>
          <div class="nothing">
            <p>{{ nothing(active, query, model.noun) }}</p>
            <button class="secondary" type="button" @click="showAll">
              Show all {{ count(model.ships.length, model.noun) }}
            </button>
          </div>
        </template>
      </LedgerBoard>
      <nav v-if="model.pages.length" class="pages" aria-label="More of this list">
        <span>{{ model.range }}</span>
        <a v-for="page in model.pages" :key="page.href" class="key" :href="page.href">{{
          page.label
        }}</a>
      </nav>
    </template>
    <EmptyView
      v-else
      class="vacant-harbor"
      :mark="model.title"
      :lines="[
        model.empty || `No ${model.noun.many} in this list.`,
        'What you own shows up here with its place and condition.',
      ]"
    >
      <a v-if="model.market" class="key" :href="model.market">See what the market offers</a>
    </EmptyView>
    <ShipReading
      v-if="reading && anchor"
      ref="panel"
      :ship="reading"
      :preview="!held"
      :anchor="anchor"
      :selected="checked.has(reading.key)"
      :others="picked.length - Number(checked.has(reading.key))"
      :noun="model.noun"
      :face="face(reading.place.at(-1) ?? '')"
      @dismiss="close"
      @size="resize"
    />
    <div ref="foot" class="foot">
      <div
        v-if="answer"
        :key="answer.text"
        class="answer"
        :class="answer.warning ? 'warning' : 'passing'"
      >
        <UiIcon :name="answer.warning ? 'warning' : 'check'" :size="16" />
        <span aria-hidden="true">{{ answer.text }}</span>
        <button
          class="close-key key"
          type="button"
          aria-label="Close the answer"
          title="Close the answer"
          @click="silenced = answer.text"
        >
          <UiIcon name="close" :size="15" />
        </button>
      </div>
      <LedgerDock
        v-if="picked.length"
        :checked="picked"
        :shown="shown"
        :action="model.action"
        :select-none="model.selectNone"
        :reach="model.reach"
        :noun="model.noun"
        :face="face"
        @find="locate"
        @drop="drop"
      />
    </div>
  </div>
</template>
