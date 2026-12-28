<script setup lang="ts">
import { computed, ref } from 'vue'
import CraftMark from './CraftMark.vue'
import CoursePin from '../screens/CoursePin.vue'
import type { Chart, Field, Square, Tile } from './model'

const props = defineProps<{
  chart: Chart
  craft: string
  here: Square | null
  goal?: Square | null
  /** The two fields that a square on this map stands for. A number on the edge sets one of them. */
  x?: Field | null
  y?: Field | null
}>()
const emit = defineEmits<{ set: [field: Field, value: string] }>()

/** Only on a planet is it known that the first square is 0, 0. */
const numbered = computed(() => /^planet:/iu.test(props.chart.title))
const looking = ref<Square | null>(null)
const read = computed(() => looking.value ?? props.goal ?? null)
const count = (length: number) => Array.from({ length }, (_, index) => index)
const edges = computed(() => [
  { name: 'X', axis: 'x' as const, field: props.x, numbers: count(props.chart.columns) },
  { name: 'Y', axis: 'y' as const, field: props.y, numbers: count(props.chart.rows) },
])
/** Many squares leave no room for a key on each number, and a finger needs more room than a mouse. */
const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
const roomy = computed(() => Math.max(props.chart.columns, props.chart.rows) <= 12)
const pressable = computed(() => roomy.value && !touch)

function look(event: PointerEvent) {
  const sheet = event.currentTarget
  if (!(sheet instanceof HTMLElement) || event.pointerType === 'touch') return
  const { left, top, width, height } = sheet.getBoundingClientRect()
  const at = (value: number, size: number, squares: number) =>
    Math.min(squares - 1, Math.max(0, Math.floor((value / size) * squares)))
  const { columns, rows } = props.chart
  const x = at(event.clientX - left, width, columns)
  const y = at(event.clientY - top, height, rows)
  if (looking.value?.x !== x || looking.value.y !== y) looking.value = { x, y }
}

const share = (value: number, whole: number) => `${(value / whole) * 100}%`
function spread({ x, y, width, height, image }: Tile) {
  const { columns, rows } = props.chart
  return {
    left: share(x, columns),
    top: share(y, rows),
    width: share(width, columns),
    height: share(height, rows),
    backgroundImage: image,
    backgroundSize: `${100 / width}% ${100 / height}%`,
  }
}
const seat = ({ x, y }: Square) => ({
  left: share(x, props.chart.columns),
  top: share(y, props.chart.rows),
  width: share(1, props.chart.columns),
  height: share(1, props.chart.rows),
})
</script>

<template>
  <div
    class="chart"
    :class="{ numbered }"
    :style="{ '--columns': chart.columns, '--rows': chart.rows }"
  >
    <template v-if="numbered">
      <div
        v-for="edge in edges"
        :key="edge.axis"
        class="edge"
        :class="'edge-' + edge.axis"
        :role="edge.field && pressable ? 'group' : undefined"
        :aria-label="edge.field && pressable ? edge.field.label : undefined"
        :aria-hidden="edge.field && pressable ? undefined : 'true'"
      >
        <template v-for="number in edge.numbers" :key="number">
          <button
            v-if="edge.field && pressable"
            class="key"
            type="button"
            tabindex="-1"
            :title="`${edge.field.label} ${number}`"
            :aria-label="`${edge.field.label} ${number}`"
            :aria-pressed="goal?.[edge.axis] === number"
            :class="{ near: looking?.[edge.axis] === number }"
            :disabled="!edge.field.enabled"
            @click="emit('set', edge.field, String(number))"
          >
            {{ number }}
          </button>
          <span v-else :class="{ near: read?.[edge.axis] === number }">{{
            roomy || number % 5 === 0 ? number : ''
          }}</span>
        </template>
      </div>
    </template>
    <div class="sheet" @pointermove="look" @pointerleave="looking = null">
      <div
        v-for="(tile, index) in chart.tiles"
        :key="index"
        class="tile"
        :class="'tile-' + tile.layer"
        :style="spread(tile)"
      ></div>
      <svg v-if="chart.reach" class="reach" :viewBox="chart.scope" preserveAspectRatio="none">
        <path class="reach-under" :d="chart.reach" />
        <path :d="chart.reach" />
      </svg>
      <div class="grid"></div>
      <span v-if="numbered && looking" class="square look" :style="seat(looking)"></span>
      <span v-if="goal" class="square aim" :style="seat(goal)"
        ><span class="cross across"></span><span class="cross down"></span
        ><CoursePin set :size="22"
      /></span>
    </div>
    <p v-if="numbered && (here || goal || looking)" class="legend">
      <span v-if="here"><CraftMark />{{ craft }} {{ here.x }}, {{ here.y }}</span>
      <span v-if="goal"><CoursePin set :size="18" />Plan {{ goal.x }}, {{ goal.y }}</span>
      <span v-if="looking" class="legend-look" aria-hidden="true"
        >{{ looking.x }}, {{ looking.y }}</span
      >
    </p>
  </div>
</template>
