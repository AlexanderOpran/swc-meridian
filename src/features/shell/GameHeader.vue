<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watchEffect } from 'vue'
import BrandMark from '../../ui/BrandMark.vue'
import UiIcon from '../../ui/UiIcon.vue'
import StationMark from './StationMark.vue'
import { directory, quickLinks, type Destination } from './directory'

const props = defineProps<{
  links: Destination[]
  tools: boolean
  opening: boolean
  failed: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const expanded = ref(false)
const query = ref('')
const root = useTemplateRef<HTMLElement>('root')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const field = useTemplateRef<HTMLInputElement>('field')
const results = useTemplateRef<HTMLElement>('results')
const quick = computed(() => quickLinks(props.links))
const matches = computed(() => directory(props.links, query.value))
const count = computed(() => matches.value.reduce((sum, group) => sum + group.matches.length, 0))

function close() {
  expanded.value = false
  query.value = ''
  toggle.value?.focus()
}

async function unfold() {
  if (expanded.value) return close()
  expanded.value = true
  await nextTick()
  field.value?.focus()
}

function firstResult(event: KeyboardEvent) {
  if (event.isComposing || event.defaultPrevented) return
  event.preventDefault()
  event.stopPropagation()
  results.value?.querySelector('a')?.focus()
}

// Listen only inside this surface. A native text editor keeps its own Escape key.
watchEffect((cleanup) => {
  const element = root.value
  if (!element || !expanded.value) return
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    close()
  }
  element.addEventListener('keydown', escape)
  cleanup(() => element.removeEventListener('keydown', escape))
})
</script>

<template>
  <div ref="root" class="game-header">
    <div class="game-bar">
      <div class="wordmark">
        <BrandMark />
        <span class="game-name">Star Wars Combine</span>
      </div>
      <nav v-if="links.length || expanded" aria-label="Quick access">
        <a
          v-for="link in quick"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
        >
          <StationMark :label="link.label" :size="27" />
          {{ link.label }}
        </a>
        <button
          ref="toggle"
          type="button"
          class="navigate"
          :aria-expanded="expanded"
          :aria-controls="expanded ? 'directory' : undefined"
          @click="unfold"
        >
          <StationMark label="Navigate" :size="27" />
          <span>Navigate <UiIcon name="down" :size="14" /></span>
        </button>
      </nav>
      <button
        v-if="tools"
        class="flight-log"
        type="button"
        aria-label="Captain’s Log"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <StationMark label="Log" :size="23" />
        <span v-if="opening" role="status">Opening…</span>
        <span v-else><span class="captain">Captain’s </span>Log</span>
      </button>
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
    <p v-if="failed" class="error" role="alert">
      Couldn’t open Captain’s Log. Try the Meridian button in the browser toolbar.
    </p>
    <nav v-if="expanded" id="directory" class="directory" aria-label="Game destinations">
      <div class="directory-search">
        <label class="text-field">
          <UiIcon name="search" />
          <input
            ref="field"
            v-model="query"
            type="search"
            aria-label="Find a destination"
            placeholder="Find a destination"
            maxlength="100"
            @keydown.down="firstResult"
            @keydown.enter="firstResult"
          />
        </label>
        <button type="button" class="quiet directory-close" @click="close">
          <UiIcon name="close" :size="17" /> Close
        </button>
        <div class="directory-hint">
          <span v-if="count" role="status"
            >{{ count }} {{ count === 1 ? 'destination' : 'destinations' }}</span
          >
          <span v-if="count"><kbd>Enter</kbd> Focus first</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </div>
      <div v-if="count" ref="results" class="directory-groups">
        <div v-for="{ group, matches: routes } in matches" :key="group">
          <h2>{{ group }}</h2>
          <ul :class="{ 'long-list': routes.length > 6 }">
            <li v-for="link in routes" :key="link.label">
              <a :href="link.href" :aria-current="link.current ? 'page' : undefined">
                <StationMark :label="link.label" :size="21" />
                {{ link.label }}
                <UiIcon v-if="link.current" name="bearing" :size="17" />
                <UiIcon v-else class="route-arrow" name="right" :size="16" />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <p v-else-if="query" class="directory-empty" role="status">
        No matching destinations.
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
      <p v-else class="directory-empty" role="status">No shortcuts available. Use the game menu.</p>
    </nav>
  </div>
</template>
