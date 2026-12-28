<script setup lang="ts">
import type { PageMenu } from '../../adapters/page-nav'
import UiIcon from '../../ui/UiIcon.vue'

defineProps<{ menus: readonly PageMenu[] }>()

/** A single destination is a key of its own. Several share one that opens. */
const alone = (menu: PageMenu) => (menu.links.length === 1 ? menu.links[0] : undefined)

function run(event: MouseEvent, press: (() => void) | null) {
  const key = event.currentTarget
  if (key instanceof HTMLElement) key.closest<HTMLElement>('[popover]')?.hidePopover()
  press?.()
}

function step(event: KeyboardEvent) {
  const here = event.currentTarget
  if (!(here instanceof HTMLElement) || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
  const keys = Array.from(
    here.closest('[popover]')?.querySelectorAll<HTMLElement>('a, button') ?? [],
  )
  const from = keys.indexOf(here)
  const next = from + (event.key === 'ArrowDown' ? 1 : -1)
  event.preventDefault()
  keys[(next + keys.length) % keys.length]?.focus()
}
</script>

<template>
  <nav class="page-nav" aria-label="More pages here">
    <template v-for="(menu, index) in menus" :key="menu.label">
      <template v-if="alone(menu)">
        <a
          v-if="alone(menu)?.href"
          class="key"
          :href="alone(menu)?.href"
          :title="alone(menu)?.note || undefined"
          :aria-current="alone(menu)?.current ? 'page' : undefined"
          >{{ menu.label }}</a
        >
        <button
          v-else
          class="key"
          type="button"
          :title="alone(menu)?.note || undefined"
          @click="run($event, alone(menu)?.press ?? null)"
        >
          {{ menu.label }}
        </button>
      </template>
      <span v-else class="page-menu">
        <button class="key" type="button" :popovertarget="'page-menu-' + index">
          {{ menu.label }}<UiIcon name="down" :size="13" />
        </button>
        <span
          :id="'page-menu-' + index"
          class="page-links"
          popover="auto"
          role="group"
          :aria-label="menu.label"
        >
          <template v-for="link in menu.links" :key="link.label">
            <a
              v-if="link.href"
              :href="link.href"
              :title="link.note || undefined"
              :aria-current="link.current ? 'page' : undefined"
              @keydown="step"
              >{{ link.label }}</a
            >
            <button
              v-else
              type="button"
              :title="link.note || undefined"
              @click="run($event, link.press)"
              @keydown="step"
            >
              {{ link.label }}
            </button>
          </template>
        </span>
      </span>
    </template>
  </nav>
</template>
