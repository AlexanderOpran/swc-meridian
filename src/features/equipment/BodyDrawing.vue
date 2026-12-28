<script setup lang="ts">
import { computed, inject } from 'vue'
import { bodies, layers, picture } from './body'
import { wearerKey, type Area } from './model'

type State = 'aimed' | 'worn' | 'locked' | 'free'

const props = defineProps<{ states: ReadonlyMap<Area, State> }>()
const { figure, theme } = inject(wearerKey, { figure: 'man', theme: 'nightwatch' } as const)
const { points, boxes } = bodies[figure]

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
  starts.flatMap(({ area, side, row }) => {
    const state = props.states.get(area)
    const [x, y] = points[area] ?? []
    return state && x !== undefined && y !== undefined
      ? [{ area, state, x, y, d: lead(side, row, x, y) }]
      : []
  }),
)

/** Each color covers the next third of the way from black to white. */
const steps = ['mid', 'high', 'peak'].map((step, index) => ({
  step,
  values: `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3 0 0 0 ${-index}`,
}))

/** The strongest state of the places that show a piece: pointed at, then worn. */
function shown(areas: readonly Area[]): State | '' {
  const states = areas.map((area) => props.states.get(area))
  return states.includes('aimed') ? 'aimed' : states.includes('worn') ? 'worn' : ''
}
const pieces = computed(() =>
  layers.map(({ name, areas }) => {
    const [x, y, width, height] = boxes[name]
    const look = areas.length ? ['piece', shown(areas)] : 'person'
    return { name, look, place: { x, y, width, height, href: picture(figure, theme, name) } }
  }),
)
</script>

<template>
  <svg class="mannequin" :class="figure" viewBox="-92 0 184 400" aria-hidden="true">
    <defs>
      <!-- Turns the grays of a picture into four colors of the theme, from shadow to highlight. -->
      <filter
        v-for="tone in ['person', 'piece']"
        :id="`tone-${tone}`"
        :key="tone"
        :class="`tone-${tone}`"
        color-interpolation-filters="sRGB"
        x="0"
        y="0"
        width="1"
        height="1"
      >
        <template v-for="{ step, values } in steps" :key="step">
          <feColorMatrix in="SourceGraphic" :values="values" :result="`${step}-mask`" />
          <feFlood :class="step" />
          <feComposite :in2="`${step}-mask`" operator="in" :result="step" />
        </template>
        <feFlood class="low" />
        <feMerge result="colored">
          <feMergeNode />
          <feMergeNode in="mid" />
          <feMergeNode in="high" />
          <feMergeNode in="peak" />
        </feMerge>
        <feComposite in="colored" in2="SourceAlpha" operator="in" />
      </filter>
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
    <ellipse class="shadow" cy="387" rx="44" ry="6" />
    <image
      v-for="{ name, look, place } in pieces"
      :key="name"
      :class="[name, look]"
      v-bind="place"
    />
    <g v-for="tie in ties" :key="tie.area" class="tie" :class="tie.state">
      <path :d="tie.d" />
      <circle :cx="tie.x" :cy="tie.y" r="2.8" />
    </g>
  </svg>
</template>
