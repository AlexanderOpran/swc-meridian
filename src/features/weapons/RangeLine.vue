<script setup lang="ts">
import { computed } from 'vue'
import StanceMark from './StanceMark.vue'
import { amount, isFriend, rangeLine, type Target } from './model'

const props = defineProps<{
  targets: readonly Target[]
  locked: ReadonlySet<number>
  /** The one that was chosen just now. */
  fresh: number | null
  /** The one under the pointer. */
  aim: number | null
}>()

/** So many marks stand on top of each other before a number takes over. */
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
/** The chosen ones and the one in question come first, so a tall pile never hides them. */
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
        v-for="tick in line.ticks"
        :key="tick.range"
        class="tick"
        :class="{ here: !tick.range }"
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
