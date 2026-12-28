<script setup lang="ts">
import StationMark from './StationMark.vue'
import UiIcon from '../../ui/UiIcon.vue'

export interface MenuLink {
  label: string
  href: string
  /** The mark, where the words themselves have none. */
  mark?: string
  current?: boolean
  /** Leaves something behind for good, so it stands by itself at the end. */
  apart?: boolean
}

defineProps<{
  id: string
  name: string
  label: string
  mark: string
  links: readonly MenuLink[]
}>()

function modified(event: KeyboardEvent) {
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.shiftKey ||
    event.metaKey ||
    event.altKey
  )
}

function open(event: KeyboardEvent) {
  if (modified(event) || !['ArrowUp', 'ArrowDown', 'Escape'].includes(event.key)) return
  const button = event.currentTarget
  if (!(button instanceof HTMLButtonElement)) return
  const panel = button.popoverTargetElement
  if (!(panel instanceof HTMLElement)) return
  if (event.key === 'Escape') {
    if (!panel.matches(':popover-open')) return
    event.preventDefault()
    event.stopPropagation()
    panel.hidePopover()
    return
  }
  event.preventDefault()
  event.stopPropagation()
  if (!panel.matches(':popover-open')) panel.showPopover({ source: button })
  const links = Array.from(panel.querySelectorAll('a'))
  const target = event.key === 'ArrowUp' ? links.at(-1) : links[0]
  target?.focus()
}

function leave(event: FocusEvent) {
  const tab = event.currentTarget
  if (
    !(tab instanceof HTMLElement) ||
    !(event.relatedTarget instanceof Node) ||
    tab.contains(event.relatedTarget)
  )
    return
  tab.querySelector<HTMLElement>(':popover-open')?.hidePopover()
}

function move(event: KeyboardEvent) {
  if (modified(event)) return
  const current = event.currentTarget
  if (!(current instanceof HTMLAnchorElement)) return
  const panel = current.closest<HTMLElement>('[popover]')
  if (!panel) return
  const links = Array.from(panel.querySelectorAll('a'))
  const from = links.indexOf(current)
  let next = from
  if (event.key === 'ArrowDown') next = (from + 1) % links.length
  else if (event.key === 'ArrowUp') next = from ? from - 1 : links.length - 1
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = links.length - 1
  else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    panel.hidePopover()
    const button = panel.previousElementSibling
    if (button instanceof HTMLButtonElement) button.focus()
    return
  } else return
  event.preventDefault()
  links[next]?.focus()
}
</script>

<template>
  <nav :aria-label="name" class="station-tab" @focusout="leave">
    <button type="button" :popovertarget="id" @keydown="open">
      <StationMark :label="mark" :size="22" />
      <span>{{ label }}</span>
      <UiIcon name="down" :size="14" />
    </button>
    <div :id="id" class="station-routes" popover="auto">
      <a
        v-for="link in links"
        :key="link.label"
        :href="link.href"
        :class="{ apart: link.apart }"
        :aria-current="link.current ? 'page' : undefined"
        @keydown="move"
      >
        <StationMark :label="link.mark ?? link.label" :size="21" />
        {{ link.label }}
        <UiIcon v-if="link.current" name="bearing" :size="16" />
      </a>
    </div>
  </nav>
</template>
