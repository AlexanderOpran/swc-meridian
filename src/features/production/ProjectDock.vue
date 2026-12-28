<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import type { Control, Notice } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import FormFields from './FormFields.vue'
import FormRefusal from './FormRefusal.vue'
import type { Project } from './model'
import { useSave } from './save'
import WorkIcon from './WorkIcon.vue'

const props = defineProps<{
  project: Project
  place: number
  total: number
  notice: Notice | null
  /** The page's answer to the last action. Shown when the dock is wide enough. */
  answer: Notice | null
}>()
const emit = defineEmits<{ close: [] }>()
const { save, settle, ready, refusal } = useSave(
  () => props.project.form,
  () => props.notice,
)
const dock = useTemplateRef<HTMLElement>('dock')
const fields = useTemplateRef<{ focus: () => void }>('fields')

function focus(name = '') {
  const control = name && dock.value?.querySelector<HTMLElement>(`[data-act="${name}"]:enabled`)
  const target =
    control || dock.value?.querySelector<HTMLElement>('[data-act]:enabled') || dock.value
  target?.focus({ preventScroll: true })
}
onMounted(() => {
  focus()
})
watch(
  () => props.project.key,
  () => nextTick(() => focus()).catch(reportError),
)
watch(
  () => !!props.project.form,
  async (open) => {
    await nextTick()
    if (open) fields.value?.focus()
    else focus('edit')
  },
)

/**
 * At either end of the queue the pressed button is disabled, so the focus moves to the other one.
 */
function move(control: Control | null, name: 'earlier' | 'later') {
  control?.press()
  nextTick(() => {
    requestAnimationFrame(() => {
      const root = dock.value?.getRootNode()
      const active = root instanceof ShadowRoot ? root.activeElement : null
      if (!active || active.matches(':disabled')) focus(name === 'earlier' ? 'later' : 'earlier')
    })
  }).catch(reportError)
}
</script>

<template>
  <div ref="dock" class="dock" role="group" tabindex="-1" :aria-label="project.name">
    <ArtCanvas class="dock-art" :paint="project.paint" />
    <div class="dock-words">
      <strong>{{ project.name }}</strong>
      <span class="dock-place">Number {{ place }} of {{ total }} in line</span>
    </div>
    <button class="key dock-close" type="button" aria-keyshortcuts="Escape" @click="emit('close')">
      <UiIcon name="close" :size="16" />Close
    </button>
    <p
      v-if="answer"
      :key="answer.text"
      class="dock-answer"
      :class="{ warning: answer.warning }"
      aria-hidden="true"
    >
      <UiIcon :name="answer.warning ? 'warning' : 'check'" :size="16" />{{ answer.text }}
    </p>
    <form v-if="project.form" class="dock-form" @submit.prevent="save" @input="settle">
      <FormRefusal :refusal="refusal" />
      <FormFields ref="fields" :fields="project.form.fields" @changed="settle" />
      <button class="primary" type="submit" :disabled="!ready">
        {{ project.form.save.label }}
      </button>
      <button
        v-if="project.form.cancel"
        class="quiet"
        type="button"
        aria-keyshortcuts="Escape"
        @click="project.form.cancel.press()"
      >
        {{ project.form.cancel.label }}
      </button>
    </form>
    <div v-else class="dock-moves">
      <span class="lift">
        <button
          class="secondary"
          type="button"
          data-act="earlier"
          :disabled="!project.earlier?.enabled"
          @click="move(project.earlier, 'earlier')"
        >
          <WorkIcon name="up" />Earlier
        </button>
        <button
          class="secondary"
          type="button"
          data-act="later"
          :disabled="!project.later?.enabled"
          @click="move(project.later, 'later')"
        >
          <UiIcon name="down" />Later
        </button>
      </span>
      <button
        v-if="project.edit"
        class="secondary"
        type="button"
        data-act="edit"
        :disabled="!project.edit.enabled"
        @click="project.edit.press()"
      >
        <UiIcon name="edit" :size="16" />{{ project.edit.label }}
      </button>
      <button
        v-if="project.remove"
        class="key danger"
        type="button"
        data-act="remove"
        :disabled="!project.remove.enabled"
        @click="project.remove.press()"
      >
        {{ project.remove.label }}<span class="spoken"> {{ project.name }}</span>
      </button>
    </div>
  </div>
</template>
