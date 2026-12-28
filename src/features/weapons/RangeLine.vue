<script setup lang="ts">
import { computed } from 'vue'
import StanceMark from './StanceMark.vue'
import { amount, isFriend, rangeLine, type Target } from './model'

const props = defineProps<{
  targets: readonly Target[]
  locked: ReadonlySet<number>
  /** Key of the target that the last press chose. */
  fresh: number | null
  /** Key of the target under the pointer or focus. */
  aim: number | null
}>()

/** Highest pile of marks at one range. More of them become a number. */
const high = 4
const line = computed(() => rangeLine(props.targets))
const tall = computed(() =>
  Math.min(high, Math.max(1, ...(line.value?.stops.map((stop) => stop.targets.length) ?? []))),
)
const words = computed(() =>
  (line.value?.stops ?? [])
    .map(({ range, targets }) => `${amount(range)}: ${targets.map(({ name }) => name).join(', ')}`)
    .join('. '),
)
/** Chosen and pointed-at targets come first, so a cut pile never hides them. */
const pile = (targets: readonly Target[]) =>
  targets
    .toSorted((a, b) => Number(isMarked(b)) - Number(isMarked(a)))
    .slice(0, targets.length > high ? high - 1 : high)
const isMarked = ({ key }: Target) => props.locked.has(key) || key === props.aim
</script>

<template>
  <div
    v-if="line"
    class="range-line"
    role="img"
    :aria-label="'Targets by range. ' + words"
    :style="{ '--tall': tall }"
  >
    <span class="range-name">Range</span>
    <span class="range-scale">
      <span
        v-for="(tick, index) in line.ticks"
        :key="tick.range"
        class="tick"
        :class="{ here: !tick.range, minor: line.ticks.length > 9 && index % 2 }"
        :style="{ '--at': tick.at }"
        >{{ tick.range ? amount(tick.range) : 'You' }}</span
      >
      <span
        v-for="stop in line.stops"
        :key="stop.range"
        class="stop"
        :class="{ lit: stop.targets.some(isMarked) }"
        :style="{ '--at': stop.at }"
      >
        <span
          v-for="target in pile(stop.targets)"
          :key="target.key"
          class="blip"
          :class="{
            locked: locked.has(target.key),
            fresh: target.key === fresh,
            aimed: target.key === aim,
          }"
        >
          <StanceMark
            :stance="target.flag?.stance ?? (isFriend(target) ? 'friend' : 'other')"
            :size="13"
          />
        </span>
        <b v-if="stop.targets.length > high" class="more"
          >+{{ stop.targets.length - pile(stop.targets).length }}</b
        >
      </span>
    </span>
  </div>
</template>
