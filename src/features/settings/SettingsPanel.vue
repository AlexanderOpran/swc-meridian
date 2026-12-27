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
  --inset: 22px;

  width: 360px;
  max-width: 100vw;
  padding: 0 var(--inset) 16px;
  background: var(--m-ink);
}

h1 {
  margin: 0 calc(-1 * var(--inset));
  padding: 16px var(--inset);
  display: flex;
  background: var(--m-panel);
  border-bottom: 1px solid var(--m-rule);
}

.switches {
  border-bottom: 1px solid var(--m-rule);
}

.theme {
  border: 0;
  min-width: 0;
  padding: 0;
  margin: 16px 0;
}

legend {
  padding: 0;
  margin-bottom: 8px;
  font-size: 16px;
  font-weight: 550;
}

.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.theme-options label {
  display: grid;
  grid-template-columns: 16px 1fr;
  align-items: center;
  gap: 6px 8px;
  padding: 8px 10px;
  border: 1px solid var(--m-control);
  border-radius: var(--m-radius);
  background: var(--m-field);
  font-weight: 550;
  line-height: 1.35;
  cursor: pointer;
}

.theme-options input {
  margin: 0;
  width: 16px;
  height: 16px;
  cursor: inherit;
}

.theme-name {
  grid-column: 1 / -1;
}

.tone {
  display: block;
  font-size: 14px;
  font-weight: 400;
  color: var(--m-soft);
}

.theme:disabled label {
  opacity: 0.58;
  cursor: default;
}

.theme-options label:has(input:checked) {
  border-color: var(--m-accent);
  color: var(--m-accent);
  background: var(--m-selected);
}

.theme-options label:has(input:focus-visible) {
  outline: 2px solid var(--m-accent);
  outline-offset: 2px;
}

.theme-options input:focus-visible {
  outline: none;
}

.theme:enabled label:hover {
  border-color: var(--m-hover);
}

@media (prefers-reduced-motion: no-preference) {
  .theme:enabled label:active {
    transform: translateY(1px);
  }
}

@media (width < 352px) {
  .settings {
    --inset: 12px;
  }

  .theme-options label {
    padding-inline: 8px;
  }
}

@media (width < 320px) {
  .theme-options {
    grid-template-columns: 1fr;
  }

  .theme-options label {
    grid-template-columns: 16px 1fr minmax(28px, 54px);
    padding-block: 6px;
  }

  .theme-name {
    grid-column: 2;
    grid-row: 1;
  }
}

.open {
  width: 100%;
  color: var(--m-accent);
  background: var(--m-raised);
  justify-content: flex-start;
}

.open svg:last-child {
  margin-left: auto;
}

.issue {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.error {
  font-size: 14px;
}
</style>
