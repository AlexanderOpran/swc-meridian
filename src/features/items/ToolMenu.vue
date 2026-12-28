<script setup lang="ts">
import { useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import type { IconName } from '../../ui/icons'

export interface ToolEntry {
  readonly label: string
  /** A link when set, otherwise a button that calls `press`. */
  readonly href?: string
  readonly press?: () => void
  readonly current?: boolean
}

defineProps<{
  id: string
  label: string
  icon?: IconName
  /** Show only the icon. The label stays available to screen readers. */
  bare?: boolean
  entries: readonly ToolEntry[]
}>()

const panel = useTemplateRef<HTMLElement>('panel')
const key = useTemplateRef<HTMLButtonElement>('key')

function run(entry: ToolEntry) {
  panel.value?.hidePopover()
  key.value?.focus({ preventScroll: true })
  entry.press?.()
}

function move(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === 'Escape') {
    if (!panel.value?.matches(':popover-open')) return
    event.preventDefault()
    event.stopPropagation()
    panel.value.hidePopover()
    key.value?.focus({ preventScroll: true })
    return
  }
  const stops = Array.from(panel.value?.querySelectorAll<HTMLElement>('a, button') ?? [])
  const here = stops.findIndex((stop) => stop.matches(':focus'))
  let next = here
  if (event.key === 'ArrowDown') next = (here + 1) % stops.length
  else if (event.key === 'ArrowUp') next = here > 0 ? here - 1 : stops.length - 1
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = stops.length - 1
  else return
  event.preventDefault()
  event.stopPropagation()
  if (!panel.value?.matches(':popover-open')) panel.value?.showPopover()
  stops[next]?.focus()
}
</script>

<template>
  <div class="tool-menu">
    <button
      ref="key"
      type="button"
      class="key"
      :class="{ bare }"
      :popovertarget="id"
      :aria-label="bare ? label : undefined"
      :title="bare ? label : undefined"
      @keydown="move"
    >
      <UiIcon v-if="icon" :name="icon" :size="17" />
      <span v-if="!bare">{{ label }}</span>
      <UiIcon v-if="!bare" name="down" :size="14" />
    </button>
    <div :id="id" ref="panel" class="tool-list" popover="auto">
      <template v-for="entry in entries" :key="entry.label">
        <a
          v-if="entry.href"
          :href="entry.href"
          :aria-current="entry.current ? 'page' : undefined"
          @keydown="move"
        >
          <span>{{ entry.label }}</span>
          <UiIcon v-if="entry.current" name="check" :size="16" />
        </a>
        <button v-else type="button" @keydown="move" @click="run(entry)">
          <span>{{ entry.label }}</span>
        </button>
      </template>
    </div>
  </div>
</template>
