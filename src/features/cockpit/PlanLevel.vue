<script setup lang="ts">
import { useId } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import type { Draft, Field, Level } from './model'

const props = defineProps<{
  level: Level
  /** The present values of its fields. */
  held: Draft['levels'][number]
  gaps: Draft['gaps']
}>()
const emit = defineEmits<{ change: [act: () => void] }>()
const id = useId()

const textOf = ({ currentTarget }: Event) =>
  currentTarget instanceof HTMLInputElement || currentTarget instanceof HTMLSelectElement
    ? currentTarget.value
    : ''
function hand(field: Field, event: Event, way: 'type' | 'settle' | 'choose') {
  const value = textOf(event)
  emit('change', () => {
    field[way](value)
  })
}
const wrong = (field: Field) => props.gaps.some((gap) => gap.field.label === field.label)
</script>

<template>
  <div class="level" role="group" :aria-labelledby="id">
    <span :id="id" class="level-name">{{ level.label }}</span>
    <template v-for="axis in ['x', 'y'] as const" :key="axis">
      <label v-if="level[axis]" class="number">
        <span aria-hidden="true">{{ axis.toUpperCase() }}</span>
        <input
          type="number"
          step="1"
          autocomplete="off"
          :aria-label="level[axis]?.label"
          :aria-invalid="level[axis] && wrong(level[axis]) ? 'true' : undefined"
          :min="level[axis]?.min || undefined"
          :max="level[axis]?.max || undefined"
          :value="held[axis]"
          :disabled="!level[axis]?.enabled"
          @input="level[axis] && hand(level[axis], $event, 'type')"
          @change="level[axis] && hand(level[axis], $event, 'settle')"
        />
      </label>
    </template>
    <span v-if="level.x && level.list" class="or">or</span>
    <span v-if="level.list" class="list">
      <select
        :aria-label="level.list.label"
        :value="held.list"
        :disabled="!level.list.enabled"
        @change="hand(level.list, $event, 'choose')"
      >
        <option
          v-for="option in level.list.options"
          :key="option.value"
          v-memo="[option]"
          :value="option.value"
        >
          {{ option.label }}
        </option>
      </select>
      <UiIcon name="down" :size="15" />
    </span>
  </div>
</template>
