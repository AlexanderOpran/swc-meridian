<script setup lang="ts">
import { computed, inject, shallowRef, watch } from 'vue'
import { bodies, layers } from './body'
import { figureKey, type Area, type Look } from './model'

const props = defineProps<{
  states: ReadonlyMap<Area, Look>
  /** Leaves out the lines to the places beside the figure. */
  alone?: boolean
}>()
const figure = inject(figureKey, 'man')
const { points, shapes } = bodies[figure]

/** On which side and in which row the line of a place starts: at the edge, under its name. */
const starts = [
  { area: 'head', side: -1, row: 0 },
  { area: 'cloak', side: -1, row: 1 },
  { area: 'left', side: -1, row: 2 },
  { area: 'left-dual', side: -1, row: 3 },
  { area: 'belt', side: -1, row: 4 },
  { area: 'back', side: 1, row: 0 },
  { area: 'chest', side: 1, row: 1 },
  { area: 'right', side: 1, row: 2 },
  { area: 'right-dual', side: 1, row: 3 },
  { area: 'legs', side: 1, row: 4 },
] as const

/** Level first, then at 45 degrees. It gets steeper where the way down is longer than the way in. */
function lead(side: number, row: number, x: number, y: number): string {
  const from = row * 80 + 54
  const slope = Math.min(92 - Math.abs(x), Math.abs(y - from))
  return `M${side * 92} ${from}H${x + side * slope}L${x} ${y}`
}
const ties = computed(() =>
  (props.alone ? [] : starts).flatMap(({ area, side, row }) => {
    const look = props.states.get(area)
    const [x, y] = points[area] ?? []
    return look && x !== undefined && y !== undefined
      ? [{ area, look, x, y, d: lead(side, row, x, y) }]
      : []
  }),
)

const pieces = computed(() =>
  layers.map(({ name, areas }) => {
    const looks = areas.flatMap((area) => props.states.get(area) ?? [])
    return {
      name,
      gear: areas.length > 0,
      worn: looks.some(({ use }) => use === 'worn'),
      aimed: looks.some(({ aimed }) => aimed),
      shapes: shapes[name],
    }
  }),
)

/** What was put on since the last look. It builds up once, from the stand to the head. */
const fresh = shallowRef<readonly string[]>([])
watch(
  () => pieces.value.filter(({ worn }) => worn).map(({ name }) => name),
  (now, before) => {
    const added = now.filter((name) => !before.includes(name))
    if (added.length) fresh.value = added
  },
)
</script>

<template>
  <svg
    class="mannequin"
    :class="figure"
    :viewBox="alone ? '-72 0 144 400' : '-92 0 184 400'"
    aria-hidden="true"
  >
    <defs>
      <!-- Light falls from the upper left: into each surface from its edge, and past it as shade. -->
      <filter
        v-for="glass in ['person', 'piece']"
        :id="`glass-${glass}`"
        :key="glass"
        :class="`glass-${glass}`"
        color-interpolation-filters="sRGB"
        x="-0.3"
        y="-0.3"
        width="1.6"
        height="1.6"
      >
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" />
        <feOffset dx="0.8" dy="2" result="below" />
        <feFlood class="shade" />
        <feComposite in2="below" operator="in" result="shade" />
        <feFlood class="glow" />
        <feComposite in2="SourceAlpha" operator="out" />
        <feGaussianBlur stdDeviation="2.3" />
        <feOffset dx="1" dy="1.8" />
        <feComposite in2="SourceAlpha" operator="in" result="glow" />
        <feMerge>
          <feMergeNode in="shade" />
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="glow" />
          <feMergeNode in="glow" />
        </feMerge>
      </filter>
      <!-- The same light on a plate: bright at its upper left, dark opposite. -->
      <linearGradient id="plate" class="glass-piece" x1="0.12" y1="0" x2="0.8" y2="1">
        <stop class="plate-lit" />
        <stop class="plate-mid" offset="0.5" />
        <stop class="plate-dim" offset="1" />
      </linearGradient>
      <linearGradient id="suit" gradientUnits="userSpaceOnUse" x1="-70" y1="20" x2="74" y2="330">
        <stop class="suit-top" />
        <stop class="suit-foot" offset="1" />
      </linearGradient>
      <linearGradient
        v-for="edge in ['person', 'piece']"
        :id="`rim-${edge}`"
        :key="edge"
        :class="`glass-${edge}`"
        gradientUnits="userSpaceOnUse"
        x1="-62"
        y1="40"
        x2="70"
        y2="330"
      >
        <stop class="rim-near" />
        <stop class="rim-far" offset="1" />
      </linearGradient>
      <radialGradient id="halo">
        <stop class="lit" />
        <stop class="lit out" offset="1" />
      </radialGradient>
      <linearGradient id="beam" x2="0" y1="1" y2="0">
        <stop class="lit" />
        <stop class="lit out" offset="1" />
      </linearGradient>
    </defs>
    <ellipse class="halo" cy="150" rx="104" ry="168" fill="url(#halo)" />
    <path class="beam" d="M-60 386L-88 120H88L60 386A60 10 0 0 1-60 386Z" fill="url(#beam)" />
    <g class="stand">
      <ellipse class="floor" cy="386" rx="62" ry="10.5" fill="url(#halo)" />
      <ellipse cy="386" rx="62" ry="10.5" />
      <ellipse cy="386" rx="49" ry="7.6" />
    </g>
    <ellipse v-if="fresh.length" class="pulse" cy="386" rx="62" ry="10.5" />
    <ellipse class="shadow" cy="387" rx="44" ry="6" />
    <g
      v-for="{ name, gear, worn, aimed, shapes: parts } in pieces"
      :key="name"
      :class="[name, gear ? 'piece' : 'person', { worn, aimed, fresh: fresh.includes(name) }]"
      @animationend="fresh = []"
    >
      <template v-for="([kind, d], index) in parts" :key="index">
        <path :class="kind" :d="d" />
        <path v-if="kind === 'face' || kind === 'deep'" class="rim" :d="d" />
      </template>
    </g>
    <g
      v-for="tie in ties"
      :key="tie.area"
      class="tie"
      :class="[tie.look.use, { aimed: tie.look.aimed }]"
    >
      <path :d="tie.d" />
      <circle :cx="tie.x" :cy="tie.y" r="2.8" />
    </g>
  </svg>
</template>
