<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import BodyDrawing from './BodyDrawing.vue'
import { seats, suits, type Area, type Gear, type Slot } from './model'
import SlotFace from './SlotFace.vue'

const props = defineProps<{
  slots: readonly Slot[]
  held: Gear | null
  filling: Slot | null
  /** The gear under the pointer in the list. The places that take it light up. */
  sight: Gear | null
}>()
const emit = defineEmits<{ press: [slot: Slot, event: MouseEvent]; sight: [gear: Gear | null] }>()
const figure = useTemplateRef<HTMLElement>('figure')

const places = computed(() =>
  props.slots
    .map((slot) => ({ slot, rank: seats.findIndex(({ code }) => code === slot.code) }))
    .map(({ slot, rank }) => ({ slot, seat: seats[rank], rank: rank < 0 ? seats.length : rank }))
    .toSorted((a, b) => a.rank - b.rank),
)
const sides = computed(() => [
  { name: 'attached', places: places.value.filter(({ seat }) => seat && seat.area !== 'spare') },
  { name: 'extras', places: places.value.filter(({ seat }) => !seat || seat.area === 'spare') },
])
const cursor = ref(0)
const stop = computed(() =>
  props.slots.some(({ code }) => code === cursor.value) ? cursor.value : places.value[0]?.slot.code,
)

/** While something is in hand, only a place that takes it or other worn gear can be pressed. */
function shut({ gear, locked, code }: Slot) {
  if (locked) return true
  if (!props.held || gear?.key === props.held.key) return false
  return gear ? gear.container : !suits(props.held, { code })
}
const takes = (slot: Slot) => !!props.held && !slot.gear && !shut(slot)

/** The place under the pointer or with the keyboard on it. */
const near = ref<number | null>(null)
/** What the body shows for each place: it is pointed at or on offer, in use, or free. */
const states = computed(
  () =>
    new Map<Area, 'aimed' | 'worn' | 'locked' | 'free'>(
      places.value.flatMap(({ slot, seat }) => {
        if (!seat) return []
        const aimed =
          takes(slot) ||
          near.value === slot.code ||
          props.filling?.code === slot.code ||
          (!props.held && suits(props.sight, slot))
        const state = slot.locked ? 'locked' : aimed ? 'aimed' : slot.gear ? 'worn' : 'free'
        return [[seat.area, state] as const]
      }),
    ),
)
function arrive({ code }: Slot, { target }: FocusEvent) {
  cursor.value = code
  if (target instanceof Element && target.matches(':focus-visible')) near.value = code
}
function point(slot: Slot | null) {
  near.value = slot?.code ?? null
  emit('sight', slot?.gear ?? null)
}

/** Follows the visible words in the name, so speech control finds the button by what it shows. */
function more(slot: Slot) {
  if (slot.locked) return `, locked. ${slot.locked}`
  if (!slot.gear) return takes(slot) ? `, put ${props.held?.name ?? ''} here` : ', empty'
  return `, ${slot.gear.name === slot.gear.type ? '' : slot.gear.name + ', '}on ${slot.name}`
}
const hint = ({ gear, locked, name }: Slot) =>
  locked ? `${name}: ${locked}` : gear ? `${name}: ${gear.name}` : name

function focus(code: number) {
  cursor.value = code
  nextTick(() =>
    figure.value
      ?.querySelector<HTMLElement>(`[data-slot="${code}"]`)
      ?.focus({ preventScroll: true }),
  ).catch(reportError)
}
/** Moves the focus to the first place that takes the thing in hand. */
function offer() {
  nextTick(() => {
    const next = places.value.find(({ slot }) => takes(slot))
    if (next) focus(next.slot.code)
  }).catch(reportError)
}

const steps: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
/** Moves to the nearest place in the direction of the arrow. Sideways distance counts double. */
function walk(event: KeyboardEvent) {
  const step = steps[event.key]
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const from = seats.find(({ code }) => code === stop.value)
  if (!from) return
  const [nearest] = places.value
    .flatMap(({ slot, seat }) => {
      if (!seat) return []
      const along = (seat.x - from.x) * step[0] + (seat.y - from.y) * step[1]
      const aside = Math.abs((seat.x - from.x) * step[1]) + Math.abs((seat.y - from.y) * step[0])
      return along > 0.3 ? [{ slot, far: along + aside * 2 }] : []
    })
    .toSorted((a, b) => a.far - b.far)
  if (nearest) focus(nearest.slot.code)
}
defineExpose({ focus, offer })
</script>

<template>
  <div ref="figure" class="figure" role="group" aria-label="On the body">
    <BodyDrawing :states="states" />
    <div v-for="side in sides" :key="side.name" :class="side.name">
      <button
        v-for="{ slot, seat } in side.places"
        :key="slot.code"
        class="socket"
        type="button"
        :class="{
          spare: side.name === 'extras',
          mirrored: side.name === 'attached' && seat?.x === 2,
          filled: slot.gear,
          locked: slot.locked,
          open: takes(slot),
          closed: held && shut(slot),
          lifted: slot.gear && slot.gear.key === held?.key,
          filling: filling?.code === slot.code,
          suits: !held && suits(sight, slot),
        }"
        :style="side.name === 'attached' && seat ? { gridRow: seat.y + 1 } : undefined"
        :data-slot="slot.code"
        :tabindex="stop === slot.code ? 0 : -1"
        :aria-pressed="slot.gear ? slot.gear.key === held?.key : filling?.code === slot.code"
        :aria-disabled="shut(slot) || undefined"
        :title="hint(slot)"
        @click="emit('press', slot, $event)"
        @focus="arrive(slot, $event)"
        @blur="near = null"
        @pointerenter="point(slot)"
        @pointerleave="point(null)"
        @keydown="walk"
      >
        <SlotFace :place="slot" :offered="takes(slot) ? held : null" />
        <span class="socket-name">{{ slot.gear?.type ?? slot.name }}</span>
        <span class="spoken">{{ more(slot) }}</span>
      </button>
    </div>
  </div>
</template>
