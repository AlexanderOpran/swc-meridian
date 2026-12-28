<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { seats, suits, type Gear, type Slot } from './model'

const props = defineProps<{
  slots: readonly Slot[]
  held: Gear | null
  filling: Slot | null
  /** What the hand points at in the list. Its places answer. */
  sight: Gear | null
}>()
const emit = defineEmits<{ press: [slot: Slot, event: MouseEvent]; sight: [gear: Gear | null] }>()
const figure = useTemplateRef<HTMLElement>('figure')

/** From head to foot, then what hangs beside the body. A place that nobody knows comes last. */
const places = computed(() =>
  props.slots
    .map((slot) => ({ slot, seat: seats.find(({ code }) => code === slot.code) }))
    .toSorted((a, b) => rank(a.seat) - rank(b.seat)),
)
const rank = (seat: (typeof seats)[number] | undefined) =>
  seat ? (seat.x === 3 ? 10 : 0) + seat.y + seat.x / 100 : 20
const cursor = ref(0)
const stop = computed(() =>
  props.slots.some(({ code }) => code === cursor.value) ? cursor.value : places.value[0]?.slot.code,
)

/** Only a lit place takes what is in hand. What is worn elsewhere can be taken up instead. */
function shut({ gear, locked, code }: Slot) {
  if (locked) return true
  if (!props.held || gear?.key === props.held.key) return false
  return gear ? gear.container : !suits(props.held, { code })
}
const takes = (slot: Slot) => !!props.held && !slot.gear && !shut(slot)

/** The visible words come first, so a spoken command works. */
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
/** Where the thing in hand can go first. */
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
/** To the nearest place in that direction, the way the eye would go. */
function walk(event: KeyboardEvent) {
  const step = steps[event.key]
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const from = seats.find(({ code }) => code === stop.value)
  if (!from) return
  const [near] = places.value
    .flatMap(({ slot, seat }) => {
      if (!seat) return []
      const along = (seat.x - from.x) * step[0] + (seat.y - from.y) * step[1]
      const aside = Math.abs((seat.x - from.x) * step[1]) + Math.abs((seat.y - from.y) * step[0])
      return along > 0.3 ? [{ slot, far: along + aside * 2 }] : []
    })
    .toSorted((a, b) => a.far - b.far)
  if (near) focus(near.slot.code)
}
defineExpose({ focus, offer })
</script>

<template>
  <div ref="figure" class="figure" role="group" aria-label="On the body">
    <!-- Drawn to the grid: the head, the hands, the belt and the legs lie under their places. -->
    <svg class="suit" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
      <path
        class="suit-body"
        d="M150 -6c-28 0-45 19-45 47 0 20 8 36 21 46l-3 14c-34 4-59 9-69 33L28 212c-5 14 2 26 14 28s21-6 24-17l24-62 10 52-10 60-6 118c-1 11 6 17 18 17h26c10 0 15-5 16-15l6-97 6 97c1 10 6 15 16 15h26c12 0 19-6 18-17l-6-118-10-60 10-52 24 62c3 11 12 19 24 17s19-14 14-28l-26-78c-10-24-35-29-69-33l-3-14c13-10 21-26 21-46 0-28-17-47-45-47z"
      />
      <path
        class="suit-line"
        d="M126 87c14 9 34 9 48 0M119 103c18 13 44 13 62 0M90 161c4-14 8-24 14-32M210 161c-4-14-8-24-14-32M100 213h100M97 232h106M90 273l52 22M210 273l-52 22M52 178l24 10M248 178l-24 10M86 352h54M214 352h-54"
      />
    </svg>
    <button
      v-for="{ slot, seat } in places"
      :key="slot.code"
      class="socket"
      type="button"
      :class="[
        seat?.area ?? 'spare',
        {
          filled: slot.gear,
          locked: slot.locked,
          open: takes(slot),
          closed: held && shut(slot),
          lifted: slot.gear && slot.gear.key === held?.key,
          filling: filling?.code === slot.code,
          suits: !held && suits(sight, slot),
        },
      ]"
      :data-slot="slot.code"
      :tabindex="stop === slot.code ? 0 : -1"
      :aria-pressed="slot.gear ? slot.gear.key === held?.key : filling?.code === slot.code"
      :aria-disabled="shut(slot) || undefined"
      :title="hint(slot)"
      @click="emit('press', slot, $event)"
      @focus="cursor = slot.code"
      @pointerenter="emit('sight', slot.gear)"
      @pointerleave="emit('sight', null)"
      @keydown="walk"
    >
      <span class="seat">
        <ArtCanvas v-if="slot.gear" :paint="slot.gear.paint" />
        <!-- What it would look like there. -->
        <ArtCanvas v-else-if="held && takes(slot)" class="ghost" :paint="held.paint" />
        <template v-else>
          <ArtCanvas v-if="slot.outline" class="outline" :paint="slot.outline" />
          <UiIcon v-if="slot.locked" class="lock" name="private" :size="17" />
        </template>
      </span>
      <span class="socket-name">{{ slot.gear?.type ?? slot.name }}</span>
      <span class="spoken">{{ more(slot) }}</span>
    </button>
  </div>
</template>
