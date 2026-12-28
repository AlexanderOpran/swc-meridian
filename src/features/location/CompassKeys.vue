<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { arrows } from './glyphs'
import { sides, type LocationModel, type Side, type Way } from './model'
import SignGlyph from './SignGlyph.vue'

const props = defineProps<{ model: LocationModel }>()
const emit = defineEmits<{ walk: [way: Way, event: MouseEvent]; light: [room: number | null] }>()
const pad = useTemplateRef<HTMLElement>('pad')

const nameOf = (way: Way | undefined) =>
  props.model.rooms.find(({ key }) => key === way?.room)?.name ?? ''
const keys = computed(() =>
  sides.map((side) => {
    const way = props.model.ways.find((each) => each.side === side)
    return { side, way, open: !!way?.enabled, name: nameOf(way) }
  }),
)
/** Arrows that point in no direction of the plan. */
const others = computed(() => props.model.ways.filter(({ side }) => !side))

const turns: Readonly<Record<string, Side>> = {
  ArrowUp: 'north',
  ArrowRight: 'east',
  ArrowDown: 'south',
  ArrowLeft: 'west',
}
function step(event: KeyboardEvent) {
  const side = turns[event.key]
  if (!side || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  pad.value?.querySelector<HTMLElement>(`[data-side="${side}"]`)?.focus()
}
const title = (side: Side) => side.charAt(0).toUpperCase() + side.slice(1)
</script>

<template>
  <div class="compass">
    <div ref="pad" class="pad" role="group" aria-label="Next door">
      <button
        v-for="{ side, way, open, name } in keys"
        :key="side"
        class="pad-key"
        type="button"
        :class="[side, { key: open }]"
        :data-side="side"
        :aria-disabled="!open"
        :aria-label="[title(side), name, open ? '' : 'no door'].filter(Boolean).join(', ')"
        :title="open ? [title(side), name].filter(Boolean).join(': ') : undefined"
        @click="way && open && emit('walk', way, $event)"
        @focus="emit('light', way?.room ?? null)"
        @blur="emit('light', null)"
        @pointerenter="emit('light', way?.room ?? null)"
        @pointerleave="emit('light', null)"
        @keydown="step"
      >
        <SignGlyph :d="arrows[side]" :size="22" />
      </button>
      <span class="pad-you"><UiIcon name="bearing" :size="20" /></span>
    </div>
    <button
      v-for="way in others"
      :key="way.label"
      class="key"
      type="button"
      :disabled="!way.enabled"
      @click="emit('walk', way, $event)"
    >
      {{ way.label }}
    </button>
  </div>
</template>
