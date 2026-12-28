<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { Notice } from '../../adapters/controls'
import { listed } from '../screens/words'
import FormFields from './FormFields.vue'
import FormRefusal from './FormRefusal.vue'
import type { ProjectForm } from './model'
import { useSave } from './save'

const props = defineProps<{
  form: ProjectForm
  /** The position that the new project would get in the queue. */
  place: number
  /** How full the queue is and how many workers are free. */
  room: string
  notice: Notice | null
}>()
const emit = defineEmits<{ saved: [] }>()
const { save, settle, ready, blank, refusal } = useSave(
  () => props.form,
  () => props.notice,
)
const fields = useTemplateRef<{ focus: () => void }>('fields')
function add() {
  if (save()) emit('saved')
}
defineExpose({ focus: () => fields.value?.focus() })
</script>

<template>
  <form class="add" aria-labelledby="add-name" @submit.prevent="add" @input="settle">
    <span class="pallet open" :class="{ planned: form.takes }">
      <span v-if="!form.takes" class="pallet-number" aria-hidden="true">{{ place }}</span>
      <span v-else class="pallet-time"><span>Takes</span><b>{{ form.takes }}</b></span>
    </span>
    <div class="add-words">
      <h2 id="add-name">Add a project<small v-if="room" class="aside">{{ room }}</small></h2>
      <FormFields ref="fields" :fields="form.fields" @changed="settle" />
      <!-- The line is always there, so the button below it doesn't move. -->
      <p class="add-takes">
        {{
          form.takes ? `Takes ${form.takes}` : blank.length ? `Still empty: ${listed(blank)}` : ''
        }}
      </p>
      <button class="primary" type="submit" :disabled="!ready">
        {{ form.save.label }}
      </button>
      <FormRefusal :refusal="refusal" />
    </div>
  </form>
</template>
