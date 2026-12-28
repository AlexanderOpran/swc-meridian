<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import GroundMap from './GroundMap.vue'
import { reading, words, type GroundMap as Ground, type Spot } from './model'

const props = defineProps<{
  map: Ground
  goal: Spot | null
  /** A press sets the goal. */
  walks: boolean
  /** The line below speaks of the goal once the player has set one. */
  chosen?: boolean
  hint: string
}>()
const lit = defineModel<Spot | null>('lit', { default: null })
const emit = defineEmits<{ press: [spot: Spot] }>()

/** The page is read again after every small change. The same ground keeps its running fight. */
const map = computed<Ground>((old) =>
  old && JSON.stringify(old) === JSON.stringify(props.map) ? old : props.map,
)
const calm = ref(false)
const paused = ref(false)
const still = computed(() => calm.value || paused.value)
const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
const follow = () => {
  calm.value = query?.matches ?? false
}
onMounted(() => {
  follow()
  query?.addEventListener('change', follow)
})
onBeforeUnmount(() => query?.removeEventListener('change', follow))

const fighting = computed(() => map.value.shots.length > 0 || map.value.bursts.length > 0)
const looking = computed(() => {
  const spot = lit.value ?? (props.chosen ? props.goal : null)
  return spot && { at: words(spot), words: reading(map.value, spot) }
})
</script>

<template>
  <div class="ground-field">
    <header v-if="$slots.default || (fighting && !calm)" class="map-head">
      <slot></slot>
      <button v-if="fighting && !calm" class="quiet hold" type="button" @click="paused = !paused">
        <UiIcon :name="paused ? 'play' : 'pause'" :size="15" />{{
          paused ? 'Show the fight' : 'Hold the fight'
        }}
      </button>
    </header>
    <GroundMap
      v-model:lit="lit"
      :map="map"
      :goal="goal"
      :still="still"
      :walks="walks"
      @press="emit('press', $event)"
    />
    <!-- What a square holds, always in the same line. -->
    <p class="map-foot" aria-hidden="true">
      <template v-if="looking"><b>{{ looking.at }}</b><span>{{ looking.words }}</span></template>
      <template v-else>{{ hint }}</template>
    </p>
  </div>
</template>
