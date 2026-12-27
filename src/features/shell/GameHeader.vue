<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { brand } from '../../brand'
import StationTabs from './StationTabs.vue'
import type { DockMode } from '../../integration/dock'
import BrandMark from '../../ui/BrandMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
import StationMark from './StationMark.vue'
import { directory, quickLinks, type Destination } from './directory'
import { matchingItems, type Item } from '../items/model'
import { needsAttention } from '../items/locations'

const props = defineProps<{
  links: Destination[]
  items?: readonly Item[]
  tools: boolean
  opening: boolean
  failed: boolean
  mode?: DockMode
  eclipse?: boolean
  menuFirst?: boolean
}>()
const emit = defineEmits<{ log: [event: MouseEvent]; menu: []; locate: [key: number] }>()

const expanded = ref(false)
const query = ref('')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const field = useTemplateRef<HTMLInputElement>('field')
const surface = useTemplateRef<HTMLDialogElement>('surface')
const results = useTemplateRef<HTMLElement>('results')
const quick = computed(() => quickLinks(props.links))
const matches = computed(() => directory(props.links, query.value))
const count = computed(() => matches.value.reduce((sum, group) => sum + group.matches.length, 0))
const equipment = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle || !props.items?.length) return []
  const hits = matchingItems(props.items, needle)
  // An exact name wins even if an earlier item has that text in its room or type.
  const exact = hits.findIndex((item) => item.name.toLowerCase() === needle)
  if (exact > 0) hits.unshift(...hits.splice(exact, 1))
  return hits
})
const searchLabel = computed(() =>
  props.items?.length ? 'Find a destination or item' : 'Find a destination',
)
const inSpine = computed(() => props.mode === 'spine')
const activity = computed(() => props.links.find((link) => link.current))
const inResults = ref(false)
let origin: HTMLElement | null = null

function close() {
  if (!expanded.value) return
  expanded.value = false
  inResults.value = false
  query.value = ''
  surface.value?.close?.()
  const back = origin?.isConnected ? origin : toggle.value
  back?.focus({ preventScroll: true })
  origin = null
}

function locate(key: number) {
  close()
  emit('locate', key)
}

async function unfold(from?: HTMLElement) {
  if (expanded.value) return close()
  origin = from ?? toggle.value
  expanded.value = true
  await nextTick()
  const dialog = surface.value
  if (dialog && typeof dialog.showModal === 'function') dialog.showModal()
  else dialog?.setAttribute('open', '')
  field.value?.focus({ preventScroll: true })
}

// A held modifier must never turn Enter or an arrow in a game editor into navigation.
function routeKeys(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return
  const source = event.composedPath()[0]
  if (!(source instanceof HTMLElement)) return
  if (event.altKey) {
    if (
      event.code !== 'KeyK' ||
      event.repeat ||
      !toggle.value ||
      (!expanded.value &&
        (source.isContentEditable ||
          source.closest(
            'input, textarea, select, [role="textbox"], [role="combobox"], [contenteditable]',
          ) ||
          document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')))
    )
      return
    event.preventDefault()
    unfold(source === document.body ? undefined : source).catch(close)
    return
  }
  if (!expanded.value || !surface.value?.contains(source)) return
  const inSearch = source === field.value
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  if (
    !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter', 'Home', 'End'].includes(event.key)
  )
    return
  if (inSearch && !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return
  // Follow the rendered columns, including a one-column directory at high zoom.
  // Read geometry only for a navigation key, never for a search keystroke.
  const links = Array.from(
    results.value?.querySelectorAll<HTMLElement>('a, button') ?? [],
    (link) => {
      const { left, top } = link.getBoundingClientRect()
      return { link, left, top, inventory: Number(link instanceof HTMLButtonElement) }
    },
  ).sort((a, b) => a.inventory - b.inventory || a.left - b.left || a.top - b.top)
  const anchors = links.map(({ link }) => link)
  const index = anchors.findIndex((link) => link === source)
  if (!inSearch && index === -1) return
  // Enter in the field selects a result. Only an ordinary link may navigate.
  let target: HTMLElement | undefined | null
  if (event.key === 'ArrowDown' || (event.key === 'Enter' && inSearch))
    target = anchors[index + 1] ?? field.value
  else if (event.key === 'ArrowUp')
    target = inSearch ? anchors.at(-1) : (anchors[index - 1] ?? field.value)
  else if (!inSearch && event.key === 'Home') target = anchors[0]
  else if (!inSearch && event.key === 'End') target = anchors.at(-1)
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const current = links[index]
    if (!current) return
    target = links
      .filter(({ left }) => (event.key === 'ArrowLeft' ? left < current.left : left > current.left))
      .sort((a, b) => Math.abs(a.top - current.top) - Math.abs(b.top - current.top))[0]?.link
  } else return
  event.preventDefault()
  event.stopPropagation()
  target?.focus()
}

onMounted(() => document.addEventListener('keydown', routeKeys))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', routeKeys)
  surface.value?.close?.()
})
</script>

<template>
  <div class="game-header" :class="{ 'has-spine': inSpine, compact: mode === 'compact' }">
    <div class="game-bar">
      <div v-if="inSpine" class="world-location">
        <span>{{ brand.name }}</span>
        <span v-if="activity" class="divider" aria-hidden="true"></span>
        <StationTabs v-if="activity" :links="links" :context="activity" />
      </div>
      <BrandMark v-else />
      <StationTabs v-if="mode === 'strip' && links.length" :links="links" />
      <nav
        v-if="mode === 'compact' && quick.length"
        class="compact-quick"
        aria-label="Quick access"
      >
        <a
          v-for="link in quick"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
        >
          <StationMark :solid="eclipse" :label="link.label" :size="19" />
          <span>{{ link.label }}</span>
        </a>
      </nav>
      <button
        v-if="links.length || expanded"
        ref="toggle"
        type="button"
        class="navigate"
        aria-label="Navigate"
        aria-haspopup="dialog"
        aria-keyshortcuts="Alt+K"
        :aria-expanded="expanded"
        :aria-controls="expanded ? 'directory' : undefined"
        @click="unfold()"
      >
        <StationMark :solid="eclipse" :label="eclipse ? 'Search' : 'Navigate'" :size="19" />
        <span>Navigate</span><kbd aria-hidden="true"></kbd>
      </button>
      <button
        v-if="mode && !inSpine"
        class="game-menu"
        type="button"
        :aria-expanded="menuFirst"
        :aria-pressed="menuFirst"
        aria-label="Game menu"
        title="Toggle the game's original menus"
        @click="$emit('menu')"
      >
        <UiIcon name="stations" :size="19" />
        <span>Menu</span>
      </button>
      <button
        v-if="tools && !inSpine"
        class="flight-log"
        type="button"
        aria-label="Captain’s Log"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <StationMark label="Log" :solid="eclipse" :size="19" />
        <span v-if="opening" role="status">Opening…</span>
        <span v-else><span class="captain">Captain’s </span>Log</span>
      </button>
      <div class="orbit" aria-hidden="true">
        <svg
          v-if="expanded"
          class="horizon"
          viewBox="0 0 360 96"
          aria-hidden="true"
          fill="currentColor"
        >
          <path
            class="sweep"
            d="M2 62Q168 48 358 82"
            fill="none"
            stroke="currentColor"
            pathLength="1"
          />
          <g class="stars">
            <circle cx="23" cy="50" r="1.2" />
            <circle cx="48" cy="29" r="1" />
            <circle cx="67" cy="61" r="1.6" />
            <circle cx="122" cy="48" r="1.1" />
            <circle cx="163" cy="72" r="1.2" />
            <circle cx="214" cy="26" r="1.5" />
            <circle cx="258" cy="55" r="1.2" />
            <circle cx="321" cy="38" r="1.4" />
          </g>
        </svg>
      </div>
    </div>
    <p v-if="failed" class="error" role="alert">
      Couldn’t open Captain’s Log. Try the Meridian button in the browser toolbar.
    </p>
    <dialog
      v-if="expanded"
      id="directory"
      ref="surface"
      class="directory"
      aria-label="Navigate"
      closedby="any"
      @cancel.prevent="close"
    >
      <nav aria-label="Game destinations">
        <div class="directory-search">
          <label class="text-field">
            <StationMark :solid="eclipse" label="Navigate" :size="24" />
            <input
              ref="field"
              v-model="query"
              type="search"
              :aria-label="searchLabel"
              :placeholder="searchLabel"
              maxlength="100"
              autocomplete="off"
              spellcheck="false"
            />
          </label>
          <button type="button" class="quiet directory-close" @click="close">
            <UiIcon name="close" :size="18" /> Close
          </button>
        </div>
        <div
          v-if="count || equipment.length"
          ref="results"
          class="directory-body"
          @focusin="inResults = true"
          @focusout="inResults = false"
        >
          <div v-if="count" class="directory-groups">
            <div v-for="{ group, matches: routes } in matches" :key="group">
              <h2>{{ group }}</h2>
              <ul :class="{ 'long-list': routes.length > 6 }">
                <li v-for="link in routes" :key="link.label">
                  <a :href="link.href" :aria-current="link.current ? 'page' : undefined">
                    <StationMark :solid="eclipse" :label="link.label" :size="21" />
                    {{ link.label }}
                    <UiIcon v-if="link.current" name="bearing" :size="17" />
                    <UiIcon v-else class="route-arrow" name="right" :size="16" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <section v-if="equipment.length" class="directory-items" aria-label="Items on this page">
            <h2>
              Items on this page
              <span v-if="equipment.length > 8">First 8 of {{ equipment.length }}</span>
            </h2>
            <ul>
              <li v-for="item in equipment.slice(0, 8)" :key="item.key">
                <button type="button" @click="locate(item.key)">
                  <StationMark :solid="eclipse" label="Items" :size="23" />
                  <span>
                    {{ item.name }}
                    <small>{{ [item.type, ...item.location].join(' · ') }}</small>
                  </span>
                  <span v-if="needsAttention(item)" class="item-warning">
                    <UiIcon name="warning" :size="17" /> <span class="key-name">Warning</span>
                  </span>
                  <span class="item-go">Locate <UiIcon name="right" :size="16" /></span>
                </button>
              </li>
            </ul>
          </section>
        </div>
        <p v-else-if="query" class="directory-empty" role="status">
          {{ items?.length ? 'No matching destinations or items.' : 'No matching destinations.' }}
          <button
            type="button"
            class="quiet"
            @click="
              query = '';
              field?.focus()
            "
          >
            Clear search
          </button>
        </p>
        <p v-else class="directory-empty" role="status">
          No shortcuts available. Use the game menu.
        </p>

        <div class="directory-hint">
          <span v-if="count || equipment.length" role="status">
            <template v-if="count"
              >{{ count }} {{ count === 1 ? 'destination' : 'destinations' }}</template
            >
            <template v-if="count && equipment.length"> · </template>
            <template v-if="equipment.length"
              >{{ equipment.length }} {{ equipment.length === 1 ? 'item' : 'items' }}</template
            >
          </span>
          <span v-if="count || equipment.length"
            ><kbd
              ><UiIcon name="down" :size="13" class="up-key" /><span class="key-name">Up</span></kbd
            ><kbd><UiIcon name="down" :size="13" /><span class="key-name">Down</span></kbd>
            Move</span
          >
          <span v-if="count || equipment.length"
            ><kbd>Enter</kbd> {{ inResults ? 'Open' : 'Focus' }}</span
          >
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </nav>
    </dialog>
  </div>
</template>
