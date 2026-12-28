<script setup lang="ts">
import { useTemplateRef, watchPostEffect } from 'vue'
import { floatBeside } from '../../integration/floating'
import UiIcon from '../../ui/UiIcon.vue'
import type { Skill } from './model'

const props = defineProps<{
  skill: Skill
  group: string
  anchor: HTMLElement
  /** Opened by a press, so it stays open until it is closed. Otherwise it follows the pointer. */
  pinned: boolean
}>()
const emit = defineEmits<{ close: [restore: boolean] }>()
const pane = useTemplateRef<HTMLElement>('pane')

watchPostEffect((cleanup) => {
  const { anchor, pinned } = props
  const panel = pane.value
  if (!panel) return
  panel.setAttribute('role', pinned ? 'dialog' : 'tooltip')
  const release = floatBeside(anchor, panel, (restore) => emit('close', restore), anchor, {
    align: 'start',
  })
  // One panel serves all skills, so it is released before it moves to the next anchor.
  cleanup(() => release(true))
})
</script>

<template>
  <div
    ref="pane"
    class="floating-detail skill-reading"
    popover="manual"
    aria-labelledby="skill-name"
  >
    <h2 id="skill-name">{{ skill.name }}</h2>
    <p class="skill-place">{{ group }} <span>Level {{ skill.level }}</span></p>
    <p>{{ skill.text }}</p>
    <button
      v-if="pinned"
      class="icon-button"
      type="button"
      :aria-label="'Close ' + skill.name"
      title="Close (Esc)"
      aria-keyshortcuts="Escape"
      @click="emit('close', true)"
    >
      <UiIcon name="close" :size="17" />
    </button>
  </div>
</template>
