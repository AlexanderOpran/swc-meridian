<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { roomSign } from './glyphs'
import {
  doorways,
  roomTowards,
  sideOf,
  wayTo,
  type LocationModel,
  type Room,
  type Side,
} from './model'
import SignGlyph from './SignGlyph.vue'

const props = defineProps<{
  model: LocationModel
  /** The route to the lit room, both ends included. */
  way: readonly number[]
}>()
const emit = defineEmits<{ walk: [room: Room] }>()
/** The room under the pointer or focus, here or in a list beside the plan. */
const lit = defineModel<number | null>('lit', { required: true })

const sheet = useTemplateRef<HTMLElement>('sheet')
const you = useTemplateRef<HTMLElement>('you')
const width = ref(0)
const cursor = ref<number | null>(null)

// The layout is computed in pixels, so text keeps its size at every width.
let watcher: ResizeObserver | undefined
onMounted(() => {
  const element = sheet.value
  if (!element) return
  width.value = element.clientWidth
  watcher = new ResizeObserver(() => {
    width.value = element.clientWidth
  })
  watcher.observe(element)
})
onBeforeUnmount(() => watcher?.disconnect())

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value))
/** The gap between two rooms, as a fraction of a room. The doors are drawn in it. */
const spread = 0.27
/** Rooms smaller than this, in pixels, show a sign instead of a name. */
const named = 92

const size = computed(() => {
  const { columns, rows } = props.model
  const large = width.value > 1000
  const edge = width.value < 520 ? 20 : 28
  // High enough for names, but the arrows below must stay on a 768px screen.
  const tall = large
    ? 560
    : between(384, rows * named * (1 + spread) - named * spread + 2 * edge + 1, 532)
  const fit = (space: number, count: number) => (space - 2 * edge) / (count * (1 + spread) - spread)
  const most = large ? 148 : 112
  const tile = Math.floor(between(44, Math.min(fit(width.value, columns), fit(tall, rows)), most))
  const gap = Math.round(tile * spread)
  const across = columns * (tile + gap) - gap + 2 * edge
  return {
    tile,
    gap,
    width: Math.max(across, width.value),
    height: rows * (tile + gap) - gap + 2 * edge,
    left: edge + Math.max(0, (width.value - across) / 2),
    top: edge,
  }
})
const spotOf = ({ column, row }: { readonly column: number; readonly row: number }) => {
  const { tile, gap, left, top } = size.value
  return { x: Math.round(left + column * (tile + gap)), y: top + row * (tile + gap) }
}
const here = computed(() => props.model.rooms.find((room) => room.here))
const onWay = computed(() => new Set(props.way))
const cells = computed(() =>
  props.model.rooms.map((room) => ({
    room,
    ...spotOf(room),
    sign: roomSign(room.name),
    way: onWay.value.has(room.key) && !room.here,
  })),
)
const byKey = computed(() => new Map(cells.value.map((cell) => [cell.room.key, cell])))

/** Lets “Entrance/Exit” break after the slash instead of inside a word. */
const breakable = (name: string) => name.replaceAll('/', '/\u200B')

/** All rooms and the gaps between neighbors as one shape, for the outline of the craft. */
const hull = computed(() => {
  const { tile, gap } = size.value
  const taken = new Set(props.model.rooms.map(({ column, row }) => `${column} ${row}`))
  return cells.value
    .map(({ x, y, room: { column, row } }) => {
      const east = taken.has(`${column + 1} ${row}`)
      const south = taken.has(`${column} ${row + 1}`)
      const corner = east && south && taken.has(`${column + 1} ${row + 1}`)
      const box = (width: number, height: number) => `M${x} ${y}h${width}v${height}h${-width}z`
      const long = tile + gap + 1
      return [
        box(tile, tile),
        east ? box(long, tile) : '',
        south ? box(tile, long) : '',
        corner ? box(long, long) : '',
      ].join('')
    })
    .join('')
})
const doors = computed(() =>
  props.model.passages.flatMap((door) => {
    const [a, b] = [byKey.value.get(door.a), byKey.value.get(door.b)]
    if (!a || !b) return []
    const half = size.value.tile / 2
    const steps = [props.way.indexOf(door.a), props.way.indexOf(door.b)] as const
    const way = steps[0] >= 0 && steps[1] >= 0 && Math.abs(steps[0] - steps[1]) === 1
    // The arrow points along the route, or away from the player's room.
    const back = way ? steps[1] < steps[0] : b.room.here
    const [from, to] = back ? [b, a] : [a, b]
    const beside = from.room.here && to.room.enabled
    return [
      {
        id: door.id,
        open: door.open,
        way,
        beside,
        x: (a.x + b.x) / 2 + half,
        y: (a.y + b.y) / 2 + half,
        turn: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
      },
    ]
  }),
)
/** Center of the player's mark. In a large room it takes the place of the room's sign. */
const spot = computed(() => {
  const at = here.value && spotOf(here.value)
  const inset = size.value.tile < named ? size.value.tile / 2 : 31
  return at ? { x: at.x + inset, y: at.y + inset } : null
})

/** Scrolls a plan that is wider than its panel to the player. */
function centre(behavior: ScrollBehavior) {
  const element = sheet.value
  if (!element || !spot.value || element.scrollWidth <= element.clientWidth) return
  element.scrollTo?.({ left: spot.value.x - element.clientWidth / 2, behavior })
}
watch(
  () => size.value.tile + size.value.width,
  () => centre('instant'),
  { flush: 'post' },
)

// After a move the mark travels along the route instead of jumping.
watch(
  () => here.value?.key,
  (now, before) => {
    cursor.value = null
    if (now === undefined || before === undefined) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    nextTick(() => {
      centre(calm ? 'instant' : 'smooth')
      const end = byKey.value.get(now)
      const path = wayTo(props.model.passages, before, now).flatMap(
        (key) => byKey.value.get(key) ?? [],
      )
      if (calm || !end || path.length < 2) return
      you.value?.animate?.(
        path.map(({ x, y }) => ({ translate: `${x - end.x}px ${y - end.y}px` })),
        {
          duration: Math.min(900, 260 + 140 * (path.length - 1)),
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        },
      )
    }).catch(reportError)
  },
)

function told(room: Room): string {
  const name = room.name || 'Unnamed room'
  if (room.here) return `${name}, you are here`
  const side = here.value && room.near ? sideOf(here.value, room) : null
  const far = here.value ? wayTo(props.model.passages, here.value.key, room.key).length - 1 : 0
  return [name, side ?? (far > 0 ? doorways(far) : ''), room.enabled ? '' : 'no way there']
    .filter(Boolean)
    .join(', ')
}

const stop = computed(() => (byKey.value.has(cursor.value ?? -1) ? cursor.value : here.value?.key))
const turns: Readonly<Record<string, Side>> = {
  ArrowUp: 'north',
  ArrowRight: 'east',
  ArrowDown: 'south',
  ArrowLeft: 'west',
}
function look(event: KeyboardEvent, from: Room) {
  const side = turns[event.key]
  if (!side || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const next = roomTowards(props.model.rooms, from, side)
  if (!next) return
  cursor.value = next.key
  sheet.value?.querySelector<HTMLElement>(`[data-room="${next.key}"]`)?.focus()
}
</script>

<template>
  <div ref="sheet" class="deck" role="group" aria-label="Plan of the rooms">
    <div
      v-if="width"
      class="deck-sheet"
      :class="{ small: size.tile < named, tiny: size.tile < 60 }"
      :style="{ inlineSize: size.width + 'px', blockSize: size.height + 'px' }"
    >
      <svg
        :width="size.width"
        :height="size.height"
        aria-hidden="true"
        focusable="false"
        :style="{ '--gap': size.gap }"
      >
        <path class="hull-line" :d="hull" />
        <path class="hull-floor" :d="hull" />
        <g
          v-for="door in doors"
          :key="door.id"
          class="door"
          :class="{ way: door.way, beside: door.beside, shut: !door.open }"
          :transform="`translate(${door.x} ${door.y}) rotate(${door.turn})`"
        >
          <rect
            class="door-floor"
            :x="-size.gap / 2 - 2"
            :y="-size.tile * 0.19"
            :width="size.gap + 4"
            :height="size.tile * 0.38"
          />
          <path
            class="door-jamb"
            :d="`M${-size.gap / 2} ${-size.tile * 0.19}h${size.gap}M${-size.gap / 2} ${size.tile * 0.19}h${size.gap}`"
          />
          <path
            v-if="!door.open"
            class="door-leaf"
            :d="`M0 ${-size.tile * 0.19}v${size.tile * 0.38}`"
          />
          <path v-else-if="door.way || door.beside" class="door-arrow" d="M-3-6 3 0-3 6" />
        </g>
      </svg>
      <button
        v-for="cell in cells"
        :key="cell.room.key"
        class="tile"
        type="button"
        :class="{
          here: cell.room.here,
          near: cell.room.near && cell.room.enabled,
          key: cell.room.enabled,
          way: cell.way,
          lit: lit === cell.room.key,
          bare: !cell.room.name,
        }"
        :style="{
          insetInlineStart: cell.x + 'px',
          insetBlockStart: cell.y + 'px',
          inlineSize: size.tile + 'px',
          blockSize: size.tile + 'px',
        }"
        :data-room="cell.room.key"
        :tabindex="stop === cell.room.key ? 0 : -1"
        :aria-label="told(cell.room)"
        :aria-current="cell.room.here ? 'location' : undefined"
        :aria-disabled="!cell.room.enabled"
        @click="cell.room.enabled && emit('walk', cell.room)"
        @focus="((cursor = cell.room.key), (lit = cell.room.key))"
        @blur="lit = null"
        @pointerenter="lit = cell.room.key"
        @pointerleave="lit = null"
        @keydown="look($event, cell.room)"
      >
        <SignGlyph
          v-if="cell.sign && !cell.room.here"
          :d="cell.sign"
          :size="size.tile < named ? 22 : 26"
        />
        <span v-if="cell.room.name" class="tile-name">{{ breakable(cell.room.name) }}</span>
      </button>
      <span
        v-if="spot"
        ref="you"
        class="you"
        :style="{ insetInlineStart: spot.x + 'px', insetBlockStart: spot.y + 'px' }"
        ><UiIcon name="bearing" :size="size.tile < 60 ? 18 : 22"
      /></span>
    </div>
  </div>
</template>
