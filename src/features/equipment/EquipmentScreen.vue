<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import EmptyView from '../screens/EmptyView.vue'
import { useScreenKeys } from '../screens/keys'
import LoadMeter from '../screens/LoadMeter.vue'
import BodyFigure from './BodyFigure.vue'
import CheckDock from './CheckDock.vue'
import GearList from './GearList.vue'
import GearReading from './GearReading.vue'
import HandTray from './HandTray.vue'
import {
  allGear,
  bodyChange,
  ownersOf,
  shortlist,
  strain,
  type Aim,
  type EquipmentModel,
  type Gear,
  type Slot,
} from './model'

const props = defineProps<{ model: EquipmentModel }>()
const body = useTemplateRef<{ focus: (code: number) => void; offer: () => void }>('body')
const list = useTemplateRef<{ focus: (key: number) => void; reveal: (key: number) => void }>('list')
const search = useTemplateRef<HTMLInputElement>('search')
const query = ref('')
const owner = ref('')
const filling = ref<number | null>(null)
const aim = ref<Aim>(null)
/** The gear under the pointer, in the list or on the body. The other side marks it. */
const sight = shallowRef<Gear | null>(null)

const everything = computed(() => allGear(props.model))
const find = (key: number | undefined) => everything.value.find((gear) => gear.key === key) ?? null
const place = computed(() => props.model.slots.find(({ code }) => code === filling.value) ?? null)
const owners = computed(() => ownersOf(props.model.gear))
const shown = computed(() =>
  shortlist(props.model.gear, { slot: place.value, owner: owner.value, query: query.value }),
)
// A card that is filtered out from under the pointer sends no pointerleave. One that stays keeps its
// mark when the page is read again.
watch(shown, (now) => {
  sight.value = now.find(({ key }) => key === sight.value?.key) ?? null
})
const narrowed = computed(() => !!place.value || !!owner.value || !!query.value.trim())
const tally = computed(() => {
  const total = props.model.gear.length
  if (!total) return ''
  if (narrowed.value) return `${shown.value.length} of ${total} shown`
  const worn = props.model.gear.filter((gear) => gear.worn).length
  return `${total} ${total === 1 ? 'item' : 'items'}, ${worn} equipped`
})
const nothing = computed(() => {
  if (!props.model.gear.length) return 'The game lists no gear here.'
  return place.value && !query.value.trim() && !owner.value
    ? `Nothing here goes on ${place.value.name}.`
    : 'Nothing here matches.'
})

// The page never says what it has selected. So the hand is the gear that was pressed here last, and
// it is empty again once that gear has changed its place.
interface Hand {
  readonly key: number
  readonly seat: number | null
  /** Repeats the press that picked it up, which puts it back. */
  readonly back: () => void
  /** Returns the focus to where it was picked up. */
  readonly origin: () => void
}
const hand = shallowRef<Hand | null>(null)
const held = computed(() => find(hand.value?.key))
/** What the last move asked for. Once the page shows the result, the text says that. */
const word = shallowRef<{
  readonly key: number
  readonly seat: number | null
  readonly type: string
  readonly text: string
  readonly done: boolean
} | null>(null)
// The game's message stays beside the hand until the player's next move hides it. The game can send
// the same words twice, so after a move the next change of the page shows them again.
const read = ref('')
let waiting = false
const answer = computed(() => (props.model.notice?.text === read.value ? null : props.model.notice))
function goOn() {
  waiting = false
  word.value = null
  read.value = props.model.notice?.text ?? ''
}
const burdens = computed(() => {
  const change = bodyChange(held.value, aim.value)
  const { weight, volume } = props.model
  return [
    { label: 'Weight', unit: 'kg' as const, load: weight, by: change.weight },
    { label: 'Volume', unit: 'm³' as const, load: volume, by: change.volume },
  ].flatMap(({ load, ...rest }) =>
    load ? [{ ...rest, load, note: strain(load, rest.unit, rest.by) }] : [],
  )
})
const said = computed(() => (held.value ? `${held.value.name} in hand` : word.value?.text))

function take(gear: Gear, press: () => void, origin: () => void, event?: MouseEvent) {
  if (held.value && held.value.key !== gear.key && gear.container) return
  if (held.value?.key === gear.key) return putBack()
  press()
  goOn()
  hand.value = { key: gear.key, seat: gear.seat, back: press, origin }
  // Only for the keyboard (detail is 0): move the focus to the first place that takes it.
  if (event?.detail === 0) body.value?.offer()
}
function putBack() {
  const now = hand.value
  if (!now) return
  hand.value = null
  now.back()
  now.origin()
}
function send(gear: Gear, target: string, press: () => void) {
  hand.value = null
  aim.value = null
  goOn()
  waiting = true
  const { key, seat, type } = gear
  word.value = { key, seat, type, text: `${type} to ${target}`, done: false }
  press()
}
function put(slot: Slot) {
  if (!held.value) return
  send(held.value, slot.name, slot.press)
  body.value?.focus(slot.code)
}
function drop() {
  const origin = hand.value?.origin
  if (held.value) send(held.value, 'the floor', props.model.floor.press)
  origin?.()
}
function pressSlot(slot: Slot, event: MouseEvent) {
  if (slot.locked) return
  if (slot.gear) take(slot.gear, slot.press, () => body.value?.focus(slot.code), event)
  else if (!held.value) filling.value = filling.value === slot.code ? null : slot.code
  else if (held.value.fits.includes(slot.code)) put(slot)
}
watch(everything, () => {
  const now = hand.value
  if (now && find(now.key)?.seat !== now.seat) hand.value = null
  const last = word.value
  const gear = last && find(last.key)
  if (last && !last.done && gear?.seat !== last.seat) {
    const slot = props.model.slots.find(({ code }) => code === gear?.seat)
    const text = slot ? `${last.type} is on ${slot.name}` : `${last.type} is off the body`
    word.value = { ...last, text, done: true }
  }
})

// The page's checkboxes are not reactive. Raising this number reads them again.
const pulse = ref(0)
const picked = computed(() =>
  pulse.value < 0 ? [] : props.model.gear.filter((gear) => gear.check?.on()),
)
const checked = computed(() => new Set(picked.value.map(({ key }) => key)))
function check(gear: Gear) {
  gear.check?.press()
  goOn()
  pulse.value++
  if (gear.check?.on()) list.value?.reveal(gear.key)
}
function uncheck(gear: Gear) {
  if (!gear.check?.on()) return
  check(gear)
  if (!picked.value.length) list.value?.focus(gear.key)
}
function locate(gear: Gear) {
  if (!shown.value.includes(gear)) clear()
  list.value?.focus(gear.key)
}
let unwatch: (() => void) | undefined
onMounted(() => (unwatch = props.model.watch(() => pulse.value++)))
onBeforeUnmount(() => unwatch?.())
watch(
  () => props.model,
  () => {
    pulse.value++
    if (waiting) read.value = ''
    waiting = false
  },
)

const reading = ref<number | null>(null)
const opener = shallowRef<HTMLElement | null>(null)
function open(gear: Gear, key: HTMLElement) {
  opener.value = key
  reading.value = reading.value === gear.key ? null : gear.key
}

function clear() {
  filling.value = null
  owner.value = ''
  query.value = ''
}
function showAll() {
  clear()
  search.value?.focus()
}
function unfit() {
  const code = filling.value
  filling.value = null
  if (code !== null) body.value?.focus(code)
}
useScreenKeys((event) => {
  // The Info panel closes itself with Escape.
  if (event.key !== 'Escape' || reading.value !== null) return
  if (hand.value) putBack()
  else if (query.value) query.value = ''
  else if (filling.value !== null) unfit()
  else if (owner.value) owner.value = ''
  else return
  event.preventDefault()
})
</script>

<template>
  <div class="equipment">
    <div class="self">
      <section class="outfit" :aria-label="model.wearer || 'Equipped'">
        <header class="outfit-head">
          <h2>{{ model.wearer || 'Equipped' }}</h2>
          <dl>
            <div v-for="fact in model.facts" :key="fact.label">
              <dt>{{ fact.label }}</dt>
              <dd>{{ fact.value }}</dd>
            </div>
          </dl>
        </header>
        <BodyFigure
          ref="body"
          :slots="model.slots"
          :held="held"
          :filling="place"
          :sight="sight"
          @press="pressSlot"
          @sight="sight = $event"
        />
        <div v-if="burdens.length" class="burden">
          <template v-for="{ label, unit, load, by, note } in burdens" :key="label">
            <LoadMeter
              :class="{ strained: note }"
              :label="label"
              :unit="unit"
              :load="load"
              :change="by"
            />
            <p v-if="note" class="burden-note warning">{{ note }}</p>
          </template>
        </div>
      </section>
      <HandTray
        :model="model"
        :held="held"
        :word="word"
        :answer="answer"
        :checked="picked.length"
        @put="put"
        @drop="drop"
        @back="putBack"
        @aim="aim = $event"
        @close="goOn"
      />
    </div>
    <div class="supply">
      <div class="supply-head">
        <div class="supply-tools">
          <div class="count">
            <h2>Gear</h2>
            <p class="count-shown" role="status">{{ tally }}</p>
          </div>
          <label v-if="model.gear.length" class="text-field"
            ><UiIcon name="search" :size="16" /><span class="spoken">Find gear</span
            ><input
              ref="search"
              v-model="query"
              type="search"
              autocomplete="off"
              placeholder="Find gear"
          /></label>
          <label v-if="owners.length > 1" class="filter-field owners">
            <span class="spoken">Owner</span>
            <select v-model="owner">
              <option value="">All owners</option>
              <option v-for="name in owners" :key="name" :value="name">{{ name }}</option>
            </select>
            <UiIcon name="down" :size="15" />
          </label>
          <button
            v-if="place"
            class="fitting key"
            type="button"
            aria-pressed="true"
            title="Show gear for every place"
            @click="unfit"
          >
            Fits {{ place.name }}<UiIcon name="close" :size="14" />
          </button>
        </div>
      </div>
      <GearList
        v-if="shown.length"
        ref="list"
        :model="model"
        :shown="shown"
        :held="held"
        :checked="checked"
        :sight="sight"
        :reading="reading"
        @pick="(gear, event) => take(gear, gear.pick, () => list?.focus(gear.key), event)"
        @check="check"
        @read="open"
        @sight="sight = $event"
      />
      <EmptyView
        v-else-if="!model.gear.length"
        class="on-panel"
        mark="Equipment"
        :lines="[nothing]"
      />
      <div v-else class="bare">
        <p>{{ nothing }}</p>
        <button v-if="narrowed" class="secondary" type="button" @click="showAll">
          Show all gear
        </button>
      </div>
      <CheckDock
        v-if="picked.length"
        :checked="picked"
        :shown="shown"
        :action="model.action"
        :answer="answer"
        @find="locate"
        @drop="uncheck"
        @run="waiting = true"
      />
    </div>
    <p class="spoken" role="status">{{ said }}</p>
    <GearReading :gear="find(reading ?? undefined)" :opener="opener" @close="reading = null" />
  </div>
</template>
