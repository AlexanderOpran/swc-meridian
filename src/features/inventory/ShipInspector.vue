<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import BearingSight from '../../ui/BearingSight.vue'
import ShipParticulars from './ShipParticulars.vue'
import type { Ship } from './model'

const props = defineProps<{
  ship: Ship
  ships: readonly Ship[]
  compact: boolean
  tools: boolean
  opening: boolean
  failed: boolean
  paint: (canvas: HTMLCanvasElement, key: string) => () => void
}>()
const emit = defineEmits<{ step: [delta: number]; close: []; log: [event: MouseEvent] }>()

const artwork = ref<HTMLCanvasElement>()
const previous = ref<HTMLButtonElement>()
const next = ref<HTMLButtonElement>()
const index = computed(() => props.ships.findIndex((item) => item.key === props.ship.key))

async function step(delta: number) {
  const trigger = delta < 0 ? previous.value : next.value
  const focused = trigger?.matches(':focus')
  emit('step', delta)
  await nextTick()
  // A focused button that gets disabled would lose the focus to the body.
  if (focused && trigger?.disabled) {
    const reverse = delta < 0 ? next.value : previous.value
    reverse?.focus({ preventScroll: true })
  }
}

watchEffect(
  (cleanup) => {
    if (artwork.value) cleanup(props.paint(artwork.value, props.ship.key))
  },
  { flush: 'post' },
)
</script>

<template>
  <aside aria-label="Ship details">
    <div class="inspector-bar">
      <button v-if="compact" type="button" class="quiet return-to-list" @click="$emit('close')">
        <UiIcon name="back" /> Back to ships
      </button>
      <span v-else>Ship {{ index + 1 }} of {{ ships.length }}</span>
      <div class="step-controls">
        <button
          ref="previous"
          type="button"
          class="icon-button"
          aria-label="Previous ship"
          :disabled="index === 0"
          @click="step(-1)"
        >
          <UiIcon name="left" />
        </button>
        <button
          ref="next"
          type="button"
          class="icon-button"
          aria-label="Next ship"
          :disabled="index >= ships.length - 1"
          @click="step(1)"
        >
          <UiIcon name="right" />
        </button>
        <button
          v-if="!compact"
          class="icon-button close-detail return-to-list"
          type="button"
          aria-label="Close details"
          @click="$emit('close')"
        >
          <UiIcon name="close" />
        </button>
      </div>
    </div>
    <div v-if="ship.artwork" :key="ship.key" class="artwork">
      <BearingSight />
      <canvas ref="artwork" role="img" :aria-label="ship.name"></canvas>
    </div>
    <ShipParticulars :ship="ship">
      <button
        v-if="tools"
        type="button"
        class="secondary log-action"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <UiIcon name="log" />{{ opening ? 'Opening…' : 'Open Personal Notes' }}
        <UiIcon name="external" :size="16" />
      </button>
      <p v-if="failed" class="error" role="alert">
        Couldn’t open your notes. Try the toolbar instead.
      </p>
    </ShipParticulars>
  </aside>
</template>
