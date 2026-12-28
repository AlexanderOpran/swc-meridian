<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { brand } from '../../brand'
import CrestMark from '../../ui/CrestMark.vue'
import { railLinks, type Destination } from './directory'
import { quickKeys, useQuickKeys } from './quick-keys'
import StationMark from './StationMark.vue'
import { withNearbyPages } from '../../adapters/nearby-pages'

const props = defineProps<{
  links: Destination[]
  /** Address of the page that the player is on the way to. */
  going?: string
  menuFirst: boolean
  tools: boolean
  opening: boolean
}>()
defineEmits<{ menu: []; log: [event: MouseEvent] }>()
const pages = computed(() => withNearbyPages(props.links, document))
const sets = computed(() => railLinks(pages.value, props.going))
const keys = computed(() => quickKeys(pages.value))
const spine = useTemplateRef<HTMLElement>('spine')
const numbered = useQuickKeys((index) =>
  // Without the rail on the screen nobody can see the numbers.
  spine.value?.checkVisibility()
    ? spine.value.querySelectorAll<HTMLElement>('.destinations a')[index]
    : undefined,
)

// The light of the rail glides from this station to the next one.
watch(
  () => props.going,
  () => {
    const from = spine.value?.querySelector('a[aria-current]')
    const to = spine.value?.querySelector('a[data-meridian-going]')
    if (!from || !to || from === to) return
    if (!window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return
    const way = from.getBoundingClientRect().top - to.getBoundingClientRect().top
    const glide = to.animate([{ transform: `translateY(${way}px)` }, { transform: 'none' }], {
      pseudoElement: '::before',
      duration: 260,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    })
    // The next page keeps the last picture of this one for a moment.
    window.addEventListener('pageswap', () => glide.finish(), { once: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <nav ref="spine" class="stations hull" :class="{ numbered }" aria-label="Quick access">
    <span class="emblem" role="img" :aria-label="brand.name"><CrestMark :size="34" /></span>
    <div class="destinations">
      <div v-for="(set, index) in sets" :key="index" class="station-set">
        <a
          v-for="link in set"
          :key="link.label"
          :href="link.href"
          :aria-current="link.current ? 'page' : undefined"
          :data-meridian-going="link.href === going ? '' : undefined"
          :aria-keyshortcuts="
            keys.includes(link.label) ? `Alt+${keys.indexOf(link.label) + 1}` : undefined
          "
        >
          <StationMark :label="link.label" />
          <span>{{ link.label }}</span>
          <kbd
            v-if="keys.includes(link.label)"
            aria-hidden="true"
            :data-keys="keys.indexOf(link.label) + 1"
          ></kbd>
        </a>
      </div>
    </div>
    <button
      type="button"
      class="game-menu"
      aria-label="Game menu"
      :aria-expanded="menuFirst"
      @click="$emit('menu')"
    >
      <StationMark label="Menu" />
      <span>Menu</span>
    </button>
    <button
      v-if="tools"
      type="button"
      class="flight-log"
      aria-label="Personal Notes"
      :aria-busy="opening"
      @click="$emit('log', $event)"
    >
      <StationMark label="Notes" />
      <span>{{ opening ? 'Opening…' : 'Notes' }}</span>
    </button>
  </nav>
</template>
