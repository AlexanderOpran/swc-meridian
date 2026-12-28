<script setup lang="ts">
import { nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { brand } from '../../brand'
import { themes, type PreferencesStore, type Theme } from '../../settings/model'
import { useDocumentTheme } from '../../settings/useDocumentTheme'
import { usePreferences } from '../../settings/usePreferences'
import BrandMark from '../../ui/BrandMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
import StationMark from '../shell/StationMark.vue'
import PreferenceSwitch from './PreferenceSwitch.vue'

const props = defineProps<{ store: PreferencesStore; openLog: () => Promise<void> }>()
const { view, pending, issue, toggle, setTheme, retry } = usePreferences(props.store)
const opening = ref(false)
const failed = ref(false)
const themeGroup = useId()
const selection = ref<Theme>()
/** The first settings have arrived. Before that every switch would look turned off. */
const ready = ref(false)
const panel = useTemplateRef<HTMLElement>('panel')
let priorFocus: Element | null = null

useDocumentTheme(() => view.value.theme)

// Chromium takes the focus from a control that is disabled while its change is saved.
watch(pending, async (saving) => {
  ready.value ||= !saving
  if (saving) {
    const active = document.activeElement
    priorFocus = panel.value?.contains(active) ? active : null
    return
  }
  const control = priorFocus
  priorFocus = null
  if (!(control instanceof HTMLElement)) return
  await nextTick()
  if (control.isConnected && document.activeElement === document.body) {
    control.focus({ preventScroll: true })
  }
})

async function chooseTheme(theme: Theme) {
  // The browser has already moved the selection. Without this it stays there if saving fails.
  selection.value = theme
  try {
    await setTheme(theme)
  } finally {
    selection.value = undefined
  }
}

async function launch() {
  failed.value = false
  opening.value = true
  try {
    await props.openLog()
  } catch {
    failed.value = true
  } finally {
    opening.value = false
  }
}
</script>

<template>
  <main ref="panel" class="settings" :class="{ waiting: !ready }" aria-label="Extension settings">
    <BrandMark heading />
    <div class="switches" :aria-busy="pending">
      <PreferenceSwitch
        :label="brand.name + ' enabled'"
        :hint="
          view.enabled ? 'Turn it off to see the game as it was.' : 'The game shows its own pages.'
        "
        :checked="view.enabled"
        :disabled="pending"
        @toggle="toggle('enabled')"
      />
    </div>
    <fieldset class="theme" :disabled="pending || !view.enabled" :aria-busy="pending">
      <legend>Theme</legend>
      <div class="theme-options">
        <label v-for="option in themes" :key="option.value" :for="themeGroup + option.value">
          <input
            :id="themeGroup + option.value"
            :name="themeGroup"
            type="radio"
            :value="option.value"
            :aria-label="option.label"
            :aria-describedby="themeGroup + option.value + '-tone'"
            :checked="(selection ?? view.theme) === option.value"
            @change="chooseTheme(option.value)"
          />
          <span class="theme-swatch" v-bind="{ 'data-palette': option.value }" aria-hidden="true">
            <span class="sample-page">
              <span class="sample-card"></span>
              <span class="sample-card"></span>
              <span class="sample-key"></span>
            </span>
          </span>
          <span class="theme-name">
            {{ option.label }}
            <span class="tone">{{ option.tone }}</span>
          </span>
          <span :id="themeGroup + option.value + '-tone'" hidden>
            {{ option.tone }} with {{ option.accent }} accents
          </span>
        </label>
      </div>
    </fieldset>
    <div v-if="issue" class="issue">
      <span class="error" role="alert">{{ issue }}</span>
      <button class="quiet" type="button" @click="retry">Retry</button>
    </div>
    <div class="switches parts" :aria-busy="pending">
      <PreferenceSwitch
        label="Visual redesign"
        hint="New navigation and game pages."
        :checked="view.redesign"
        :disabled="pending || !view.enabled"
        @toggle="toggle('redesign')"
      />
      <PreferenceSwitch
        label="Personal tools"
        hint="Private notes, kept on this device."
        :checked="view.tools"
        :disabled="pending || !view.enabled"
        @toggle="toggle('tools')"
      />
    </div>
    <button
      class="secondary open"
      type="button"
      :disabled="pending || !view.enabled || !view.tools || opening"
      @click="launch"
    >
      <StationMark class="lit" label="Log" /> Open Captain’s Log
      <UiIcon name="external" :size="16" />
    </button>
    <p v-if="failed" class="error" role="alert">Couldn’t open the log. Try again.</p>
  </main>
</template>

<style scoped>
.settings {
  --inset: 20px;

  width: 360px;
  max-width: 100vw;
  padding: 0 var(--inset) var(--inset);
  background: var(--m-ink);
}

.waiting > * {
  visibility: hidden;
}

/* The scene behind the game in the current theme. */
h1 {
  display: flex;
  margin: 0 calc(-1 * var(--inset));
  padding: 18px var(--inset) 26px;
  background:
    linear-gradient(transparent 56%, var(--m-ink)),
    var(--m-scene) 60% 47% / 620px auto no-repeat;
}

.theme {
  min-width: 0;
  margin: 6px 0 18px;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 9px;
  padding: 0;
  font-size: 16px;
  font-weight: 560;
}

.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.theme-options label {
  /* Read here, where it still belongs to the theme in use. The samples have their own. */
  --window: var(--m-lens-round);
  --face: var(--m-key);
  --face-lit: var(--m-key-lit);
  --edge: var(--m-key-rim);
  --edge-lit: var(--m-key-rim-lit);

  position: relative;
  display: grid;
  gap: 7px;
  padding: 6px 6px 9px;
  border-radius: var(--m-round-part);
  background: var(--face);
  box-shadow: var(--edge);
  font-size: 14px;
  font-weight: 580;
  line-height: 1.35;
  cursor: pointer;
}

.theme-options input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}

/* A game page in small, drawn with the colors and corners of its own theme. */
.theme-options .theme-swatch {
  --sample-round: 4px;

  position: relative;
  height: 66px;
  padding: 9px 0 0 14px;
  overflow: hidden;
  border: 0;
  border-radius: var(--window);
  background: var(--m-hull);
  corner-shape: inherit;
}

.theme-swatch[data-palette='daywatch'] {
  --sample-round: 2px;
}

.theme-swatch[data-palette='eclipse'] {
  --sample-round: 0 4px;
}

/* The rail: the current station and two others. */
.theme-swatch::before {
  content: '';
  position: absolute;
  inset: 14px auto auto 4px;
  width: 6px;
  height: 26px;
  background: linear-gradient(
    var(--m-hull-ring) 6px,
    transparent 0 10px,
    var(--m-hull-line) 0 16px,
    transparent 0 20px,
    var(--m-hull-line) 0
  );
}

.sample-page {
  display: grid;
  grid-template: 4px 1fr 9px / 1fr 1fr;
  gap: 5px 4px;
  height: 100%;
  padding: 7px;
  border-start-start-radius: 5px;
  background: var(--m-ink) var(--m-scene) 62% 72% / 172px auto no-repeat;
}

.sample-page::before {
  content: '';
  grid-column: 1 / -1;
  width: 54%;
  border-radius: 1px;
  background: var(--m-text);
}

.sample-card {
  border-radius: var(--sample-round);
  background: var(--m-plate);
  box-shadow: inset 0 0 0 1px var(--m-plate-edge);
}

.sample-key {
  grid-column: 2;
  border-radius: var(--sample-round);
  background: var(--m-prime);
}

.theme-name {
  padding-inline: 4px;
}

.tone {
  display: block;
  color: var(--m-soft);
  font-size: 13px;
  font-weight: 430;
}

.theme:disabled label {
  cursor: default;
}

.theme-options label:has(input:checked) {
  --face: var(--m-key-on);
  --face-lit: var(--m-key-on-lit);
  --edge: var(--m-key-on-rim);
  --edge-lit: var(--m-key-on-rim);

  color: var(--m-accent);
}

.theme-options label:has(input:focus-visible) {
  outline: 2px solid var(--m-accent);
  outline-offset: 2px;
}

.theme:enabled label:hover {
  background: var(--face-lit);
  box-shadow: var(--edge-lit);
}

.theme:enabled label:active {
  box-shadow: var(--m-key-down);
}

/* While a change is saved the keys are disabled too, but too briefly to look it. */
.theme[aria-busy='false']:disabled .theme-options {
  opacity: 0.5;
}

@media (width < 352px) {
  .settings {
    --inset: 12px;
  }
}

@media (width < 320px) {
  .theme-options {
    grid-template-columns: 1fr;
  }

  .theme-options label {
    grid-template-columns: 90px 1fr;
    align-items: center;
    padding: 6px;
  }
}

.parts {
  margin-bottom: 10px;
  border-top: 1px solid var(--m-rule);
}

.open {
  justify-content: flex-start;
  width: 100%;
  min-height: 44px;
}

.open:disabled .station {
  filter: saturate(0.2);
  opacity: 0.6;
}

.open svg:last-child {
  margin-left: auto;
}

.issue {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin: -8px 0 10px;
}

.error {
  font-size: 14px;
}

.open + .error {
  margin-top: 10px;
}
</style>
