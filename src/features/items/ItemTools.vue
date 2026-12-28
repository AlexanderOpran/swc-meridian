<script setup lang="ts">
import { computed } from 'vue'
import type { InventoryTools, ToolPanel } from '../../adapters/inventory-tools'
import UiIcon from '../../ui/UiIcon.vue'
import type { IconName } from '../../ui/icons'
import ToolMenu, { type ToolEntry } from './ToolMenu.vue'

/** The game's own tools for the list, as keys. Each press is one press on the original. */
const props = defineProps<{
  kit: InventoryTools
  /** The filter that is on. Its key stays lit. */
  filter: string
  /** Nothing can be chosen from an empty list. */
  empty: boolean
}>()

const icons: Readonly<Record<string, IconName>> = { Filter: 'filter', Sort: 'sort' }
/** First narrow the list, then arrange it. The rest is rare. */
const keys = computed(() =>
  ['Filter', 'Sort'].flatMap(
    (name) => props.kit.panels.find(({ label }) => label === name) ?? ([] as ToolPanel[]),
  ),
)
const more = computed<ToolEntry[]>(() => [
  ...props.kit.views
    .filter(({ current }) => !current)
    .map(({ label, href }) => ({ label: `${label} view`, href })),
  ...(props.kit.tags ? [{ label: 'Manage tags', href: props.kit.tags }] : []),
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
    <p v-else class="item-range">{{ kit.range }}</p>
  </div>
</template>
