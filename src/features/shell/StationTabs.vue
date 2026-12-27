<script setup lang="ts">
import { computed } from 'vue'
import { directory, type Destination, type Group } from './directory'
import StationMark from './StationMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
const props = defineProps<{ links: Destination[]; context?: Destination }>()
const names: Record<Group, string> = {
  Control: 'Control',
  'Personal inventory': 'Inventory',
  Manage: 'Manage',
  Community: 'Community',
}
const icons: Record<Group, string> = {
  Control: 'Room Travel',
  'Personal inventory': 'Items',
  Manage: 'Faction',
  Community: 'Community',
}
const groups = computed(() =>
  directory(props.links, '')
    .filter(({ group }) => !props.context || props.context.group === group)
    .map(({ group, matches }) => ({
      id: 'tab-' + names[group],
      label: props.context
        ? group === 'Personal inventory'
          ? group
          : props.context.label
        : names[group],
      icon: props.context?.label ?? icons[group],
      active: !props.context && matches.some((item) => item.current),
      matches,
    })),
)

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
  if (modified(event) || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
  const button = event.currentTarget
  if (!(button instanceof HTMLButtonElement)) return
  const panel = button.popoverTargetElement
  if (!(panel instanceof HTMLElement)) return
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
  <nav aria-label="Game activities" class="station-tabs">
    <div v-for="group in groups" :key="group.id" class="station-tab" @focusout="leave">
      <button
        type="button"
        :class="{ active: group.active, where: !!context }"
        :popovertarget="group.id"
        @keydown="open"
      >
        <StationMark :solid="!!context" :label="group.icon" :size="19" />
        <span>{{ group.label }}</span>
        <UiIcon name="down" :size="13" />
      </button>
      <div :id="group.id" class="station-routes" popover="auto">
        <a
          v-for="link in group.matches"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
          @keydown="move"
        >
          <StationMark :solid="!!context" :label="link.label" :size="19" />
          {{ link.label }}
          <UiIcon v-if="link.current" name="bearing" :size="16" />
        </a>
      </div>
    </div>
  </nav>
</template>
