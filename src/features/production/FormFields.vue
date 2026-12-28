<script setup lang="ts">
import { useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import type { Field } from './model'
import WorkIcon from './WorkIcon.vue'

defineProps<{ fields: readonly Field[] }>()
/**
 * Fired once the original field has the new value. The step buttons fire no input
 * event, and that of a list comes too early.
 */
const emit = defineEmits<{ changed: [] }>()
const box = useTemplateRef<HTMLElement>('box')

function change(field: Field, event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return
  field.write(input.value)
  emit('changed')
}
/** The page may not report a value set by script, so the visible field is updated here. */
function step(field: Field, index: number, by: 1 | -1) {
  const now = Number(field.value) || 0
  const next = Math.min(field.most ?? Infinity, Math.max(field.least ?? 0, now + by))
  field.write(String(next))
  const input = box.value?.querySelector<HTMLInputElement>(`[data-field="${index}"]`)
  if (input) input.value = field.value
  emit('changed')
}
defineExpose({
  focus: () => box.value?.querySelector<HTMLElement>('input, select')?.focus(),
})
</script>

<template>
  <div ref="box" class="fields">
    <div v-for="(field, index) in fields" :key="field.label" class="field" :class="field.kind">
      <label
        ><span>{{ field.label }}</span>
        <select
          v-if="field.kind === 'choice'"
          :value="field.value"
          :disabled="!field.enabled"
          @change="change(field, $event)"
        >
          <option v-for="option in field.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <input
          v-else
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :data-field="index"
          :value="field.value"
          :disabled="!field.enabled"
          @input="change(field, $event)"
        />
      </label>
      <UiIcon v-if="field.kind === 'choice'" class="field-arrow" name="down" :size="15" />
      <template v-else>
        <button
          class="key step less"
          type="button"
          :disabled="!field.enabled"
          @click="step(field, index, -1)"
        >
          <WorkIcon name="minus" :size="15" /><span class="spoken"
            >{{ field.label }}: one less</span
          >
        </button>
        <button
          class="key step more"
          type="button"
          :disabled="!field.enabled"
          @click="step(field, index, 1)"
        >
          <UiIcon name="plus" :size="15" /><span class="spoken">{{ field.label }}: one more</span>
        </button>
      </template>
    </div>
  </div>
</template>
