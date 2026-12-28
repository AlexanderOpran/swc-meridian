<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { InventoryTools, ToolPanel } from '../../adapters/inventory-tools'
import UiIcon from '../../ui/UiIcon.vue'
import type { IconName } from '../../ui/icons'
import ToolMenu, { type ToolEntry } from './ToolMenu.vue'

/** The game's own tools for the list. Each press is one press on the original control. */
const props = defineProps<{
  kit: InventoryTools
  /** Name of the active filter. Empty when none is on. */
  filter: string
  /** True when the list has no items to select. */
  empty: boolean
}>()

const icons: Readonly<Record<string, IconName>> = { Filter: 'filter', Sort: 'sort' }
/** Filter and Sort get their own keys. Other panels go into the “…” menu. */
const keys = computed(() =>
  ['Filter', 'Sort'].flatMap(
    (name) => props.kit.panels.find(({ label }) => label === name) ?? ([] as ToolPanel[]),
  ),
)
/** The panels that are open. The game can close them as well. */
const open = ref<Readonly<Record<string, boolean>>>({})
watch(
  keys,
  (panels, _, onCleanup) => {
    const stops = panels.map(({ label, follow }) =>
      follow((now) => {
        open.value = { ...open.value, [label]: now }
      }),
    )
    onCleanup(() => {
      for (const stop of stops) stop()
    })
  },
  { immediate: true },
)
const more = computed<ToolEntry[]>(() => [
  ...props.kit.views
    .filter(({ current }) => !current)
    .map(({ label, href }) => ({ label: `${label} view`, href })),
  ...(props.kit.tags ? [{ label: 'Manage tags', href: props.kit.tags }] : []),
  ...props.kit.links.map(({ label, href }) => ({ label, href })),
  ...props.kit.panels
    .filter((panel) => !keys.value.includes(panel))
    .map(({ label, press }) => ({ label, press })),
  ...(props.kit.bookmark ? [{ label: 'Link to this view', href: props.kit.bookmark }] : []),
])
const choices = computed(() =>
  props.kit.choices.map(({ label, choose }) => ({ label, press: choose })),
)
</script>

<template>
  <div class="item-tools">
    <nav class="whose" aria-label="Whose items">
      <a
        v-for="tab in kit.tabs"
        :key="tab.label"
        :href="tab.href"
        :aria-current="tab.current ? 'page' : undefined"
        >{{ tab.label }}</a
      >
    </nav>
    <div class="tool-keys">
      <button
        v-for="tool in keys"
        :key="tool.label"
        type="button"
        class="key"
        :aria-pressed="tool.label === 'Filter' && filter ? 'true' : undefined"
        :aria-expanded="open[tool.label] ?? false"
        @click="tool.press"
      >
        <UiIcon v-if="icons[tool.label]" :name="icons[tool.label] ?? 'filter'" :size="17" />
        <span>{{ tool.label }}</span>
      </button>
      <ToolMenu
        v-if="choices.length && !empty"
        id="select-items"
        label="Select"
        icon="check"
        :entries="choices"
      />
      <ToolMenu
        v-if="more.length"
        id="more-tools"
        label="More tools"
        icon="more"
        bare
        :entries="more"
      />
    </div>
    <nav v-if="kit.pages.length" class="item-pages" aria-label="Pages of this list">
      <span aria-current="page">{{ kit.range }}</span>
      <a v-for="page in kit.pages" :key="page.label" :href="page.href">{{ page.label }}</a>
    </nav>
  </div>
</template>
