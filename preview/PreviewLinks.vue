<script setup lang="ts">
import { themes } from '../src/settings/model'
import { fixtureScreens } from './screens'
import { previewLink, previewTheme } from './theme'

const props = defineProps<{ inventory: 'items' | 'ships'; native: boolean }>()
const items = props.inventory === 'items'
const screen = new URLSearchParams(location.search).get('view') ?? ''
const original = !items
  ? './native.html'
  : screen in fixtureScreens
    ? './native-screens.html'
    : './native-items.html'
const preview = items ? './items.html' : './ships.html'
const sameScreen = location.search + location.hash
const alternatives = themes
  .filter((theme) => theme.value !== previewTheme)
  .map(({ value, label }) => ({ label, href: previewLink(location.href, value) }))
</script>

<template>
  <a v-if="native" :href="previewLink(preview + sameScreen)">Preview</a>
  <template v-else>
    <a v-for="alternative in alternatives" :key="alternative.label" :href="alternative.href">
      Switch to {{ alternative.label }}
    </a>
    <a :href="previewLink('./screens.html')">All screens</a>
    <a :href="previewLink('./gallery.html')">Component gallery</a>
    <a v-if="!items" :href="previewLink('./items.html')">Item inventory</a>
    <a :href="previewLink(original + sameScreen)">Native view</a>
  </template>
</template>

<style>
.preview-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  align-items: center;
  padding: 14px 24px;
  color: var(--m-nav-copy, #d3dee6);
  background: var(--m-nav, #182633);
  border-top: 1px solid var(--m-rule, #345263);
  font: 14px/1.4 var(--m-font, 'Segoe UI', sans-serif);
}

.preview-strip button,
.preview-strip a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: var(--m-nav-current, #8de0cd);
  background: transparent;
  border: 0;
  padding: 0;
  text-decoration: underline;
  text-underline-offset: 3px;
  font: inherit;
  cursor: pointer;
}

.preview-strip :focus-visible {
  outline: 2px solid currentcolor;
  outline-offset: 3px;
}

@media (width <= 600px) {
  .preview-strip {
    gap: 4px 18px;
    padding: 16px;
  }

  .preview-strip span {
    flex-basis: 100%;
    margin-bottom: 4px;
  }

  .preview-strip :is(button, a) {
    min-height: 44px;
  }
}
</style>
