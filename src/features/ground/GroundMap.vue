<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CoursePin from '../screens/CoursePin.vue'
import FightLayer from './FightLayer.vue'
import { outline, reading, same, words, type Contact, type GroundMap, type Spot } from './model'

const props = defineProps<{
  map: GroundMap
  /** The square that the player picked, or the end of a walk. */
  goal: Spot | null
  /** Draw the fight without motion. */
  still: boolean
  /** Pressing a square sets the goal. Otherwise it only reads the square. */
  walks: boolean
}>()
/** The square under the pointer or focus, here or in a list beside the map. */
const lit = defineModel<Spot | null>('lit', { required: true })
const emit = defineEmits<{ press: [spot: Spot] }>()

const sheet = ref<HTMLElement>()
const width = ref(0)
const unit = computed(() => width.value / props.map.columns)
let measure: ResizeObserver | undefined
onMounted(() => {
  if (!sheet.value || typeof ResizeObserver === 'undefined') return
  measure = new ResizeObserver(([entry]) => {
    width.value = entry?.contentRect.width ?? 0
  })
  measure.observe(sheet.value)
})
onBeforeUnmount(() => measure?.disconnect())

const read = computed(() => lit.value ?? props.goal ?? props.map.here)
const count = (length: number) => Array.from({ length }, (_, index) => index)
const edge = computed(() => outline(props.map.seen))

const share = (value: number, whole: number) => `${(value / whole) * 100}%`
const seat = ({ x, y }: Spot) => ({
  left: share(x, props.map.columns),
  top: share(y, props.map.rows),
  width: share(1, props.map.columns),
  height: share(1, props.map.rows),
})
/** Several contacts on one square are moved apart, so none is hidden. */
const placed = computed(() =>
  props.map.contacts.map((contact) => {
    const crowd = props.map.contacts.filter(({ at }) => same(at, contact.at))
    const index = crowd.indexOf(contact)
    const step = crowd.length > 1 ? 0.62 : 0
    const across = Math.min(crowd.length, 2)
    return {
      contact,
      crowded: crowd.length > 1,
      seat: seat({
        x: contact.at.x + ((index % 2) - (across - 1) / 2) * step,
        y: contact.at.y + (Math.floor(index / 2) - (Math.ceil(crowd.length / 2) - 1) / 2) * step,
      }),
    }
  }),
)
const line = (stops: readonly Spot[]) =>
  same(stops[0], stops.at(-1)) ? '' : stops.map(({ x, y }) => `${x + 0.5},${y + 0.5}`).join(' ')
/** The game's route during a walk. */
const route = computed(() => (props.map.path.length > 1 ? line(props.map.path) : ''))
const end = computed(() => (route.value ? (props.map.path.at(-1) ?? null) : null))
/** A straight line to the goal that the player picked, unless the walk already leads there. */
const plan = computed(() => {
  const { here } = props.map
  return here && props.goal && !same(props.goal, end.value) ? line([here, props.goal]) : ''
})
/** Every fifth number. The one next to the lit number makes room for it. */
const digits = (index: number, on = -9) =>
  index === on || (index % 5 === 0 && Math.abs(index - on) > 1) ? index : ''
/** Lines of fire, shortened at both ends so they don't cover the contacts. */
const lines = computed(() =>
  props.map.shots
    .filter(({ from, to }) => !same(from, to))
    .map(({ from, to }) => {
      const length = Math.hypot(to.x - from.x, to.y - from.y)
      const [dx, dy] = [((to.x - from.x) / length) * 0.72, ((to.y - from.y) / length) * 0.72]
      return {
        x1: from.x + 0.5 + dx,
        y1: from.y + 0.5 + dy,
        x2: to.x + 0.5 - dx,
        y2: to.y + 0.5 - dy,
      }
    }),
)
/** Classes that place the “You” label where no contact stands. */
const tag = computed(() => {
  const { here, contacts, columns } = props.map
  if (!here) return []
  const taken = (row: number) =>
    row < 0 || contacts.some(({ at }) => at.y === row && Math.abs(at.x - here.x) < 3)
  return [
    !taken(here.y - 1) ? 'above' : !taken(here.y + 1) ? 'below' : 'beside',
    here.x === 0 ? 'first' : here.x === columns - 1 ? 'last' : '',
  ]
})
const bursts = computed(() =>
  props.map.bursts.filter((spot, index, all) => all.findIndex((one) => same(one, spot)) === index),
)
const fights = ({ at }: Contact) =>
  props.map.shots.some(({ from, to }) => same(from, at) || same(to, at))

function squareAt(event: MouseEvent): Spot | null {
  const field = event.currentTarget
  if (!(field instanceof HTMLElement)) return null
  const { left, top, width: wide, height: high } = field.getBoundingClientRect()
  const at = (value: number, size: number, squares: number) =>
    Math.min(squares - 1, Math.max(0, Math.floor((value / size) * squares)))
  return {
    x: at(event.clientX - left, wide, props.map.columns),
    y: at(event.clientY - top, high, props.map.rows),
  }
}
function look(event: PointerEvent) {
  const spot = squareAt(event)
  if (event.pointerType !== 'touch' && !same(spot, lit.value)) lit.value = spot
}
function press(event: MouseEvent) {
  // Enter and Space send a click without a position, so they press the lit square.
  const spot = event.detail > 0 ? squareAt(event) : lit.value
  if (!spot) return
  // Touch has no hover, so the press also lights the square.
  if (!props.walks) lit.value = spot
  emit('press', spot)
}

const moves: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
function step(event: KeyboardEvent) {
  const move = moves[event.key]
  if (!move || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const from = (props.walks ? props.goal : lit.value) ?? props.map.here ?? { x: 0, y: 0 }
  const next = {
    x: Math.min(props.map.columns - 1, Math.max(0, from.x + move[0])),
    y: Math.min(props.map.rows - 1, Math.max(0, from.y + move[1])),
  }
  if (props.walks) emit('press', next)
  else lit.value = next
}
const name = computed(() => {
  const spot = read.value
  const there = spot ? `${words(spot)}. ${reading(props.map, spot)}` : ''
  return `${props.walks ? 'Map, arrow keys move the goal' : 'Map, arrow keys read the squares'}. ${there}`
})
</script>

<template>
  <div class="ground-map" :style="{ '--columns': map.columns, '--rows': map.rows }">
    <div class="scale scale-x" aria-hidden="true">
      <span v-for="x in count(map.columns)" :key="x" :class="{ on: read?.x === x }">{{
        digits(x, read?.x)
      }}</span>
    </div>
    <div class="scale scale-y" aria-hidden="true">
      <span v-for="y in count(map.rows)" :key="y" :class="{ on: read?.y === y }">{{
        digits(y, read?.y)
      }}</span>
    </div>
    <div ref="sheet" class="field">
      <div
        class="terrain"
        :style="{
          backgroundImage: map.ground,
          width: map.columns * map.pitch + 'px',
          height: map.rows * map.pitch + 'px',
          transform: `scale(${unit / map.pitch})`,
        }"
      ></div>
      <div class="lattice"></div>
      <svg
        class="veil"
        :viewBox="`0 0 ${map.columns} ${map.rows}`"
        preserveAspectRatio="none"
        focusable="false"
        aria-hidden="true"
      >
        <template v-if="map.seen.length">
          <mask id="unseen">
            <rect :width="map.columns" :height="map.rows" fill="#fff" />
            <rect
              v-for="patch in map.seen"
              :key="`${patch.x} ${patch.y}`"
              :x="patch.x"
              :y="patch.y"
              :width="patch.width"
              :height="patch.height"
              fill="#000"
            />
          </mask>
          <rect class="dusk" :width="map.columns" :height="map.rows" mask="url(#unseen)" />
        </template>
      </svg>
      <svg
        class="veil"
        :viewBox="`0 0 ${map.columns} ${map.rows}`"
        preserveAspectRatio="none"
        focusable="false"
        aria-hidden="true"
      >
        <path v-if="edge" class="edge-under" :d="edge" />
        <path v-if="edge" class="edge-line" :d="edge" />
        <polyline v-if="route" class="course" :class="{ old: plan }" :points="route" />
        <polyline v-if="plan" class="course" :points="plan" />
        <g v-if="lines.length" class="fire-lines" :class="{ still }">
          <line v-for="(shot, index) in lines" :key="index" v-bind="shot" />
        </g>
      </svg>
      <span
        v-for="{ contact, crowded, seat: place } in placed"
        :key="contact.key"
        class="contact"
        :class="[contact.stance, { crowded, lit: same(lit, contact.at) }]"
        :style="place"
        ><span class="contact-plate" :style="{ backgroundImage: contact.image }"></span
      ></span>
      <span v-if="map.here" class="you-here" :class="tag" :style="seat(map.here)"><b>You</b></span>
      <template v-if="still">
        <span v-for="(burst, index) in bursts" :key="index" class="burst" :style="seat(burst)"
          ><svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
            <path
              d="M12 0l2.4 7.4L22 5l-4.6 6.4L24 14l-7.4 1.4L17 23l-5-5.6L7 23l.4-7.6L0 14l6.6-2.6L2 5l7.6 2.4z"
            /></svg
        ></span>
      </template>
      <FightLayer v-else-if="map.shots.length || map.bursts.length" :map="map" :unit="unit" />
      <span
        v-for="contact in still ? [] : map.contacts.filter(fights)"
        :key="contact.key"
        class="under-fire"
        :style="seat(contact.at)"
      ></span>
      <span v-if="end && !same(end, goal)" class="goal-here old" :style="seat(end)"
        ><CoursePin :size="22"
      /></span>
      <span v-if="goal && !same(goal, map.here)" class="goal-here" :style="seat(goal)"
        ><CoursePin set :size="26"
      /></span>
      <span v-if="lit" class="lit-here" :style="seat(lit)"></span>
      <button
        class="field-key"
        type="button"
        :aria-label="name"
        @click="press"
        @pointermove="look"
        @pointerleave="lit = null"
        @blur="lit = null"
        @keydown="step"
      ></button>
    </div>
  </div>
</template>
