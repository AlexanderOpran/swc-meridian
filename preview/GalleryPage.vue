<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import InventoryTools from '../src/features/inventory/InventoryTools.vue'
import { project, allShips, type Filters } from '../src/features/inventory/model'
import PreferenceSwitch from '../src/features/settings/PreferenceSwitch.vue'
import { themes, type Theme } from '../src/settings/model'
import { useDocumentTheme } from '../src/settings/useDocumentTheme'
import UiIcon from '../src/ui/UiIcon.vue'
import BrandMark from '../src/ui/BrandMark.vue'
import ShipArt from './ShipArt.vue'
import { fleet } from './fleet'
import { previewLink, previewTheme } from './theme'

const theme = ref<Theme>(previewTheme)
useDocumentTheme(() => theme.value)
watch(theme, (value) => history.replaceState(null, '', previewLink(location.href, value)))

const busy = ref(true)
const personal = ref(true)
const sample = ref('Check the spare cells on Aster Vale.')
const saved = ref('')
const disabled = computed(() => busy.value || !personal.value)

const demoShips = fleet()
const filter = ref<Filters>(allShips)
const selected = ref(new Set(demoShips.slice(0, 2).map((ship) => ship.id)))
const ships = computed(() =>
  demoShips.map((ship) => ({
    ...ship,
    key: ship.id,
    selected: selected.value.has(ship.id),
    artwork: true,
  })),
)
const view = computed(() => project(ships.value, filter.value, null, false))
const visible = computed(() => {
  const keys = new Set(view.value.visible.map((ship) => ship.key))
  return demoShips.filter((ship) => keys.has(ship.id))
})
const empty = project([], allShips, null, false)
</script>

<template>
  <main class="gallery">
    <header>
      <BrandMark />
      <label class="theme">
        Theme
        <span class="filter-field">
          <span class="theme-swatch" aria-hidden="true"></span>
          <select v-model="theme">
            <option v-for="option in themes" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <UiIcon name="down" :size="16" />
        </span>
      </label>
      <nav aria-label="Local previews">
        <a :href="previewLink('./ships.html', theme)">Ship inventory</a>
        <a :href="previewLink('./items.html', theme)">Item inventory</a>
        <a :href="previewLink('./log.html', theme)">Sample notes</a>
      </nav>
    </header>
    <h1>Component gallery</h1>
    <p>Fictional data for keyboard and layout checks. Changes clear on reload.</p>
    <div class="examples">
      <section>
        <h2>Controls</h2>
        <PreferenceSwitch
          label="Simulate saving"
          hint="Turn off to edit the sample note."
          :checked="busy"
          :disabled="false"
          @toggle="busy = !busy"
        />
        <PreferenceSwitch
          label="Personal Notes"
          hint="Enable the note editor below."
          :checked="personal"
          :disabled="busy"
          @toggle="personal = !personal"
        />
        <label class="sample">
          Sample note
          <input v-model="sample" type="text" maxlength="160" :disabled="disabled" />
        </label>
        <div class="action-row">
          <button
            type="button"
            class="primary"
            :disabled="disabled || !sample.trim() || saved === sample"
            :aria-busy="busy"
            @click="saved = sample"
          >
            {{ busy ? 'Saving…' : 'Save note' }}
          </button>
          <span role="status">
            <template v-if="!busy && !personal">Personal Notes are off.</template>
            <template v-else-if="!disabled && !sample.trim()"
              >Enter a sample note to save.</template
            >
            <template v-else-if="!disabled && saved === sample">Saved for this preview</template>
          </span>
        </div>
      </section>
      <section>
        <h2>Empty inventory</h2>
        <InventoryTools :view="empty" />
        <a :href="previewLink('./ships.html?case=empty', theme)">Open empty view</a>
        <h2>Long name</h2>
        <p class="long-name">{{ demoShips[12]?.name }}</p>
        <h2>Failed save</h2>
        <p class="error"><UiIcon name="warning" /> Couldn’t save. Your draft is still here.</p>
        <a :href="previewLink('./log.html?error', theme)">Simulate failed saves</a>
      </section>
    </div>
    <h2>Dense list</h2>
    <InventoryTools :view="view" @filter="filter = $event" />
    <ul v-if="visible.length" class="dense" aria-label="Fictional ships">
      <li v-for="ship in visible" :key="ship.id">
        <label>
          <input
            v-model="selected"
            v-bind="{ 'data-meridian-check': '' }"
            type="checkbox"
            :value="ship.id"
            :disabled="ship.disabled"
            :aria-label="'Select ' + ship.name"
          />
          <ShipArt :index="ship.art" />
          <span>{{ ship.name }}<small v-if="ship.disabled">Selection disabled</small></span>
          <span :class="{ warning: ship.warning }">
            <UiIcon v-if="ship.warning" name="warning" :size="16" /> {{ ship.status }}
          </span>
        </label>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.gallery {
  margin: 0 auto;
  width: min(94%, 1080px);
  padding-block: 20px 60px;
}

header,
nav,
.action-row {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  align-items: center;
}

header {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--m-rule);
}

.theme {
  margin-left: auto;
  order: 1;
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--m-dim);
}

.theme-swatch {
  position: absolute;
  left: 10px;
  width: 30px;
  pointer-events: none;
}

.theme select {
  padding-left: 50px;
}

.sample input {
  min-height: 40px;
  background: var(--m-field);
  color: var(--m-text);
  border: 1px solid var(--m-control);
  border-radius: var(--m-radius);
  padding: 8px 12px;
}

.sample {
  display: grid;
  gap: 8px;
  margin: 12px 0;
  color: var(--m-soft);
}

.sample input:disabled {
  color: var(--m-dim);
  background: var(--m-panel);
}

.action-row {
  color: var(--m-soft);
}

h1,
h2 {
  margin-block: 18px 8px;
}

p {
  margin-block: 8px;
}

.examples {
  display: grid;
  gap: 8px 48px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  border-block: 1px solid var(--m-rule);
  margin: 20px 0 16px;
  padding-bottom: 16px;
}

.examples :deep(.toggle) {
  padding-block: 14px;
}

.examples :deep(.inventory-tools) {
  min-height: 28px;
}

.examples :deep(.empty-ships) {
  margin-block: 4px;
}

.long-name {
  overflow-wrap: anywhere;
  max-width: 36ch;
  font-size: 19px;
  font-weight: 500;
}

.dense {
  padding: 0;
  margin: 10px 0;
  max-height: 400px;
  overflow: auto;
  list-style: none;
}

.dense label {
  display: grid;
  align-items: center;
  grid-template-columns: 40px 54px minmax(0, 1fr) minmax(120px, 22%);
  gap: 10px;
  padding: 8px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--m-rule);
}

.dense label:has(input:checked) {
  background: var(--m-checked);
}

.dense label:has(input:enabled) {
  cursor: pointer;
}

.dense label:has(input:enabled):hover {
  background: var(--m-raised);
}

.dense small {
  display: block;
  color: var(--m-dim);
  font-size: 14px;
}

.dense canvas {
  width: 54px;
  height: 34px;
}

@media (width <= 760px) {
  header,
  nav {
    gap: 4px 10px;
  }

  nav {
    order: 2;
    flex-basis: 100%;
    font-size: 14px;
  }

  .theme {
    gap: 6px;
    font-size: 14px;
  }

  .gallery a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }

  .theme .filter-field,
  .sample input {
    min-height: 44px;
  }

  .dense label {
    grid-template-columns: 40px 54px minmax(0, 1fr);
    gap: 3px 8px;
  }

  .dense input,
  .dense canvas {
    grid-row: 1 / 3;
  }

  .dense label span:last-child {
    font-size: 14px;
  }
}

@media (width < 354px) {
  .theme-swatch {
    display: none;
  }

  .theme select {
    padding-left: 10px;
  }
}
</style>
