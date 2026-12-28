<script setup lang="ts">
import { nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { brand } from '../../brand'
import { themes, type PreferencesStore, type Theme } from '../../settings/model'
import { useDocumentTheme } from '../../settings/useDocumentTheme'
import { usePreferences } from '../../settings/usePreferences'
import BrandMark from '../../ui/BrandMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
import PreferenceSwitch from './PreferenceSwitch.vue'

const props = defineProps<{ store: PreferencesStore; openLog: () => Promise<void> }>()
const { view, pending, issue, toggle, setTheme, retry } = usePreferences(props.store)
const opening = ref(false)
const failed = ref(false)
const themeGroup = useId()
const selection = ref<Theme>()
const panel = useTemplateRef<HTMLElement>('panel')
let priorFocus: Element | null = null

useDocumentTheme(() => view.value.theme)

// Chromium blurs focused controls while they are disabled during a storage write.
watch(pending, async (saving) => {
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
  // Keep the native radio selection in sync even if storage rejects the change.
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
  <main ref="panel" class="settings" aria-label="Extension settings">
    <BrandMark heading />
    <div class="switches" :aria-busy="pending">
      <PreferenceSwitch
        :label="brand.name + ' enabled'"
        :hint="
          view.enabled
            ? 'Turn off to restore the native interface.'
            : 'The native interface is active.'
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
          <span
            class="theme-swatch"
            v-bind="{ 'data-palette': option.value }"
            aria-hidden="true"
          ></span>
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
        hint="Navigation and inventory views."
        :checked="view.redesign"
        :disabled="pending || !view.enabled"
        @toggle="toggle('redesign')"
      />
      <PreferenceSwitch
        label="Personal tools"
        hint="Private notes on this device."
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
      <UiIcon name="log" /> Open Captain’s Log <UiIcon name="external" :size="16" />
    </button>
    <p v-if="failed" class="error" role="alert">Couldn’t open the log. Try again.</p>
  </main>
</template>

<style scoped>
.settings {
  --inset: 20px;

  width: 360px;
  max-width: 100vw;
  padding: 0 var(--inset) 18px;
  background: var(--m-ink);
}

/* The view the current theme gives the game. */
h1 {
  display: flex;
  margin: 0 calc(-1 * var(--inset)) 4px;
  padding: 18px var(--inset) 30px;
  background:
    linear-gradient(transparent 62%, var(--m-ink)),
    var(--m-scene) 60% 47% / 620px auto no-repeat;
}

.theme {
  min-width: 0;
  margin: 10px 0 12px;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 8px;
  padding: 0;
  font-size: 16px;
  font-weight: 560;
}

.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

/* Each choice is a key with a window on its own world. The chosen one stays down and lit. */
.theme-options label {
  /* The three samples share the corners of the theme in use, like the keys that hold them. */
  --sample-round: var(--m-lens-round);

  position: relative;
  display: grid;
  gap: 7px;
  padding: 6px 6px 9px;
  border-radius: var(--m-round-part);
  background: var(--m-key);
  box-shadow: var(--m-key-rim);
  font-size: 15px;
  font-weight: 560;
  line-height: 1.3;
  cursor: pointer;
}

.theme-options input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}

.theme-options .theme-swatch {
  height: 50px;
  border: 0;
  border-radius: var(--sample-round);
  background: var(--m-ink) var(--m-scene) 62% 72% / 172px auto no-repeat;
  corner-shape: inherit;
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
  opacity: 0.58;
  cursor: default;
}

.theme-options label:has(input:focus-visible) {
  outline: 2px solid var(--m-accent);
  outline-offset: 2px;
}

.theme:enabled label:hover {
  background: var(--m-key-lit);
  box-shadow: var(--m-key-rim-lit);
}

.theme:enabled label:active {
  box-shadow: var(--m-key-down);
}

.theme .theme-options label:has(input:checked) {
  background: var(--m-key-on);
  box-shadow: var(--m-key-on-rim);
  color: var(--m-accent);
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
    grid-template-columns: 72px 1fr;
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
}

.open svg:last-child {
  margin-left: auto;
}

.issue {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.error {
  font-size: 14px;
}
</style>
