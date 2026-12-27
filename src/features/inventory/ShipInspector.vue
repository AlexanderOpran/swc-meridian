<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import BearingSight from '../../ui/BearingSight.vue'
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
const facts = computed(() =>
  [
    { label: 'System', value: props.ship.system },
    { label: 'Position', value: props.ship.position },
    { label: 'Cargo', value: props.ship.cargo },
    { label: 'Hull', value: props.ship.hull },
  ].filter((item) => item.value),
)

async function step(delta: number) {
  const trigger = delta < 0 ? previous.value : next.value
  const focused = trigger?.matches(':focus')
  emit('step', delta)
  await nextTick()
  // A disabled endpoint would otherwise drop focus onto the document body.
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
  <aside class="inspector" aria-label="Ship details">
    <div class="inspector-bar">
      <button v-if="compact" type="button" class="quiet return-to-list" @click="$emit('close')">
        <UiIcon name="back" /> Back to ships
      </button>
      <span v-else>Ship details</span>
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
    <div class="particulars">
      <div aria-live="polite">
        <h1 v-if="compact">{{ ship.name }}</h1>
        <h2 v-else>{{ ship.name }}</h2>
        <p v-if="ship.model">{{ ship.model }}</p>
        <span v-if="ship.status" class="ship-status" :class="{ warning: ship.warning }">
          <UiIcon v-if="ship.warning" name="warning" />
          <UiIcon v-else-if="ship.status === 'In transit'" name="transit" />
          <span v-else class="status-point"></span>
          {{ ship.status }}
        </span>
        <span v-if="compact" class="ship-status">
          <UiIcon v-if="ship.selected" name="check" />
          {{ ship.selected ? 'Selected for actions' : 'Not selected for actions' }}
        </span>
      </div>
      <dl>
        <div v-for="item in facts" :key="item.label">
          <dt>{{ item.label }}</dt>
          <dd>{{ item.value }}</dd>
        </div>
      </dl>
      <button
        v-if="tools"
        type="button"
        class="secondary log-action"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <UiIcon name="log" />Open Captain’s Log<UiIcon name="external" :size="16" />
      </button>
      <p v-if="failed" class="error" role="alert">
        Couldn’t open the log. Try the toolbar instead.
      </p>
    </div>
  </aside>
</template>
