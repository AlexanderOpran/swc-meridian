<script setup lang="ts">
import { computed } from 'vue'
import type { Control, Notice } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { excess, suits, type Aim, type EquipmentModel, type Gear, type Slot } from './model'

// The hand always has its place. What is in it comes and goes, and no key moves.
const props = defineProps<{
  model: EquipmentModel
  held: Gear | null
  /** What the last press asked of the game, or what came of it. */
  word: { text: string; done: boolean } | null
  /** The game's own answer goes before that. */
  answer: Notice | null
  checked: number
}>()
const emit = defineEmits<{ put: [slot: Slot]; drop: []; back: []; aim: [aim: Aim]; close: [] }>()

const places = computed(() =>
  props.model.slots.filter((slot) => !slot.gear && !slot.locked && suits(props.held, slot)),
)
const taken = computed(() =>
  props.model.slots.filter(
    (slot) => slot.gear && slot.gear.key !== props.held?.key && suits(props.held, slot),
  ),
)
const from = computed(() => {
  const { held } = props
  if (!held) return ''
  const place = held.seat === null ? '' : props.model.slots.find((s) => s.code === held.seat)?.name
  return place ? `from ${place}` : ''
})
const advice = computed(() => {
  if (!props.held) return ''
  if (places.value.length) return 'Now press a lit place.'
  if (taken.value.length) return `${taken.value.map(({ name }) => name).join(', ')} in use.`
  return props.held.fits.length ? 'No free place fits it.' : 'It goes on no place of the body.'
})
const over = computed(() => excess(props.model, props.held))
const offers = computed<readonly Control[]>(() => (props.held ? props.model.offers : []))
</script>

<template>
  <section
    class="hand"
    :class="{ full: held, spoke: !held && (word || answer) }"
    aria-label="In hand"
  >
    <div class="hand-gear">
      <span class="hand-art"><ArtCanvas v-if="held" :paint="held.paint" /></span>
      <div v-if="held" class="hand-words">
        <strong class="hand-name">{{ held.name }}</strong>
        <span v-if="over" class="gear-over warning"
          ><UiIcon name="warning" :size="14" />{{ over }}</span
        >
        <span v-else
          >{{ held.type === held.name ? '' : held.type }}
          <template v-if="from">{{ from }}</template></span
        >
      </div>
      <p v-else-if="answer" class="hand-words answer" :class="{ warning: answer.warning }">
        <UiIcon :name="answer.warning ? 'warning' : 'check'" :size="16" />{{ answer.text }}
      </p>
      <div v-else class="hand-words">
        <strong class="hand-name">Nothing in hand</strong>
        <span v-if="word" class="hand-word" :class="{ done: word.done }"
          ><UiIcon v-if="word.done" name="check" :size="14" />{{ word.text }}</span
        >
        <span v-else>Press gear to pick it up, then a place on the body.</span>
      </div>
      <button
        v-if="held"
        class="hand-back close-key key"
        type="button"
        aria-keyshortcuts="Escape"
        aria-label="Put back"
        title="Put back"
        @click="emit('back')"
      >
        <UiIcon name="close" :size="16" />
      </button>
      <button
        v-else-if="answer"
        class="hand-back close-key key"
        type="button"
        aria-label="Close message"
        title="Close message"
        @click="emit('close')"
      >
        <UiIcon name="close" :size="16" />
      </button>
    </div>
    <div class="hand-moves">
      <p class="hand-advice">{{ advice }}</p>
      <!-- A thumb far down the list can't see the body. The free places come to it. -->
      <div v-if="places.length" class="hand-places" role="group" aria-label="Equip to">
        <button
          v-for="slot in places"
          :key="slot.code"
          class="key"
          type="button"
          @click="emit('put', slot)"
        >
          {{ slot.name }}
        </button>
      </div>
      <button
        v-for="offer in offers"
        :key="offer.label"
        class="key"
        type="button"
        :disabled="!offer.enabled"
        @click="offer.press()"
      >
        {{ offer.label }}
      </button>
      <!-- It can be picked up again, so this is a move like the others and no danger. -->
      <button
        class="hand-drop key"
        type="button"
        :disabled="!held"
        @click="emit('drop')"
        @pointerenter="emit('aim', 'floor')"
        @pointerleave="emit('aim', null)"
        @focus="emit('aim', 'floor')"
        @blur="emit('aim', null)"
      >
        <UiIcon name="download" :size="16" />Drop to floor
      </button>
    </div>
    <p v-if="checked" class="hand-checked">{{ checked }} selected in the list</p>
  </section>
</template>
