<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import type { DockMode } from '../../integration/dock'
import type { ItemsController } from '../../integration/items'
import BrandMark from '../../ui/BrandMark.vue'
import FoundText from '../../ui/FoundText.vue'
import UiIcon from '../../ui/UiIcon.vue'
import ActivityMenu from './ActivityMenu.vue'
import StationMark from './StationMark.vue'
import StatusStrip from './StatusStrip.vue'
import type { GameStrip } from '../../adapters/game-strip'
import { activityName, best, directory, quickLinks, type Destination } from './directory'
import { occupied, quickKeys } from './quick-keys'
import { pageName, withNearbyPages } from '../../adapters/nearby-pages'
import ItemPortrait from '../items/ItemPortrait.vue'
import WorldMark from '../items/WorldMark.vue'
import { hiddenMatch, matchingItems, type Item } from '../items/model'
import { locations, placeOf } from '../items/locations'

const props = defineProps<{
  links: Destination[]
  /** Address of the page that the player is on the way to. */
  going?: string
  strip?: GameStrip | null
  items?: readonly Item[]
  gear?: Pick<ItemsController, 'paint' | 'placeFace'>
  tools: boolean
  opening: boolean
  failed: boolean
  mode?: DockMode
  menuFirst?: boolean
}>()
const emit = defineEmits<{
  log: [event: Event]
  menu: []
  locate: [key: number]
  jump: [place: string]
}>()

const expanded = ref(false)
const query = ref('')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const field = useTemplateRef<HTMLInputElement>('field')
const surface = useTemplateRef<HTMLDialogElement>('surface')
const results = useTemplateRef<HTMLElement>('results')
const destinations = computed(() => withNearbyPages(props.links, document))
// The name changes with the press, not when the page arrives.
const activity = computed(() =>
  destinations.value.find((link) => (props.going ? link.href === props.going : link.current)),
)
const here = computed(() =>
  activity.value ? activityName(activity.value) : pageName(document.title),
)
const quick = computed(() => quickLinks(destinations.value))
const matches = computed(() => directory(destinations.value, query.value))
const count = computed(() => matches.value.reduce((sum, group) => sum + group.matches.length, 0))
/** 2 for the whole name, 1 for the starts of words in it, 0 for a match anywhere else. */
function named({ name }: Pick<Item, 'name'>, needle: string) {
  const words = name.toLowerCase().split(/\s+/)
  if (words.join(' ') === needle) return 2
  return Number(needle.split(/\s+/).every((term) => words.some((word) => word.startsWith(term))))
}
const equipment = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle || !props.items?.length) return []
  // A match in the name comes before one in the room or the type.
  return matchingItems(props.items, needle).sort((a, b) => named(b, needle) - named(a, needle))
})
const placesOf = ({ location }: Item) => location.flatMap(({ name }) => name || []).slice(0, 3)
const grounds = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle || !props.items?.length) return []
  return locations(props.items).filter(({ label }) => named({ name: label }, needle))
})
/** The notes aren't a page of the game, so no link leads to them. */
const noted = computed(() => {
  const needle = query.value.trim().toLowerCase()
  const words = ['personal', 'notes', 'notebook', 'log']
  return (
    props.tools &&
    needle.length > 2 &&
    needle.split(/\s+/).every((term) => words.some((word) => word.startsWith(term)))
  )
})
/** The order of the result groups. The start of a name on this page beats a middle in the menus. */
const parts = computed(() => {
  const needle = query.value.trim().toLowerCase()
  const item = equipment.value[0]
  const called = grounds.value.length || (item && named(item, needle))
  // First an item with a matching name, then places, then items that only mention the words.
  const page =
    item && named(item, needle) ? (['items', 'places'] as const) : (['places', 'items'] as const)
  const found =
    called && best(destinations.value, needle) > 2 * needle.split(/\s+/).length
      ? ([...page, 'routes'] as const)
      : (['routes', ...page] as const)
  return noted.value ? (['log', ...found] as const) : found
})
/** The result that Enter opens from the search field. */
const first = computed(() => {
  if (!query.value.trim()) return ''
  const leads = {
    routes: matches.value[0]?.matches[0]?.label,
    places: grounds.value[0] && 'place:' + grounds.value[0].label,
    items: equipment.value[0]?.key,
    log: 'tool:log',
  }
  return parts.value.map((part) => leads[part]).find((lead) => lead !== undefined)
})
const tally = computed(() =>
  (
    [
      [count.value, 'destination'],
      [Number(noted.value), 'tool'],
      [grounds.value.length, 'location'],
      [equipment.value.length, 'item'],
    ] as const
  )
    .flatMap(([number, name]) => (number ? `${number} ${name}${number === 1 ? '' : 's'}` : []))
    .join(' · '),
)
/** What Enter does. Without a search it only steps into the list, which needs no hint. */
const verb = computed(() => {
  if (result.value) return result.value
  if (first.value === '') return ''
  if (typeof first.value === 'number') return 'Inspect'
  return first.value?.startsWith('place:') ? 'Go there' : 'Open'
})
const searchLabel = computed(() =>
  props.items?.length ? 'Find a destination or item' : 'Find a destination',
)
const inSpine = computed(() => props.mode === 'spine')
/** The number of a destination in the rail. */
const numbers = computed(() => (inSpine.value ? quickKeys(destinations.value) : []))
const settings = computed(() => props.links.find(({ label }) => label === 'Settings')?.href)
/** The verb of the focused result. Empty while the search field has the focus. */
const result = ref('')
let origin: HTMLElement | null = null

function close() {
  if (!expanded.value) return
  expanded.value = false
  result.value = ''
  query.value = ''
  surface.value?.close?.()
  // The opener may be gone, or hidden in a game menu that has closed since.
  for (const back of [origin, toggle.value]) {
    back?.focus({ preventScroll: true })
    if (back?.matches(':focus')) break
  }
  origin = null
}

function locate(key: number) {
  close()
  emit('locate', key)
}

function openLog(event: Event) {
  close()
  emit('log', event)
}

function jump(place: string) {
  close()
  emit('jump', place)
}

function clear() {
  query.value = ''
  field.value?.focus()
}

function describe(event: FocusEvent) {
  result.value =
    event.target instanceof HTMLButtonElement ? (event.target.dataset.verb ?? 'Inspect') : 'Open'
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

// Keys with a held modifier belong to the game's editors. Ours are Alt+K and the numbers of the rail.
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
      (!expanded.value && occupied(source))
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
  // The number of columns depends on the width and the zoom, so the arrows follow the rendered
  // positions. Reading them forces a layout, which is too slow for every search keystroke.
  const sections = Array.from(results.value?.children ?? [])
  const links = sections
    .flatMap((section, part) =>
      Array.from(section.querySelectorAll<HTMLElement>('a, button'), (link) => {
        const { left, top } = link.getBoundingClientRect()
        return { link, left, top, part }
      }),
    )
    .sort((a, b) => a.part - b.part || a.left - b.left || a.top - b.top)
  const anchors = links.map(({ link }) => link)
  const index = anchors.findIndex((link) => link === source)
  if (!inSearch && index === -1) return
  // Enter opens the first result. Without a search it only steps into the list.
  if (event.key === 'Enter' && inSearch && first.value !== '') {
    event.preventDefault()
    event.stopPropagation()
    const lit = results.value?.querySelector<HTMLElement>('.lit-result')
    if (first.value === 'tool:log') openLog(event)
    else if (lit?.matches('[aria-current]')) close()
    else lit?.click()
    return
  }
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
  <div class="game-header" :class="inSpine ? 'docked' : 'compact'">
    <div class="game-bar hull">
      <!-- The rail beside the bar already shows the brand. -->
      <ActivityMenu v-if="inSpine" :links="destinations" :activity="activity" :page="here" />
      <BrandMark v-else>
        <span v-if="here" class="activity">{{ here }}</span>
      </BrandMark>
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
          :data-meridian-going="link.href === going ? '' : undefined"
        >
          <StationMark :label="link.label" :size="20" />
          <span>{{ link.label }}</span>
        </a>
      </nav>
      <button
        v-if="destinations.length || expanded"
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
        <StationMark label="Navigate" :size="20" />
        <span>Navigate</span><kbd aria-hidden="true"></kbd>
      </button>
      <button
        v-if="mode && !inSpine"
        class="game-menu"
        type="button"
        :aria-expanded="menuFirst"
        aria-label="Game menu"
        title="Toggle the game's original menus"
        @click="$emit('menu')"
      >
        <StationMark label="Menu" :size="20" />
        <span>Menu</span>
      </button>
      <button
        v-if="tools && !inSpine"
        class="flight-log"
        type="button"
        aria-label="Personal Notes"
        :aria-busy="opening"
        @click="$emit('log', $event)"
      >
        <StationMark label="Notes" :size="20" />
        <span v-if="opening" role="status">Opening…</span>
        <span v-else><span class="personal">Personal </span>Notes</span>
      </button>
      <StatusStrip v-if="strip && inSpine" :strip="strip" :settings="settings" :compact="false" />
    </div>
    <StatusStrip v-if="strip && !inSpine" :strip="strip" compact />
    <p v-if="failed" class="error" role="alert">
      Couldn’t open your notes. Try the Meridian button in the browser toolbar.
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
            <StationMark class="lit" label="Navigate" />
            <input
              ref="field"
              v-model="query"
              type="search"
              data-meridian-finder=""
              :aria-label="searchLabel"
              :placeholder="searchLabel"
              maxlength="100"
              autocomplete="off"
              spellcheck="false"
            />
            <button
              v-if="query"
              type="button"
              class="clear-search"
              aria-label="Clear search"
              title="Clear search"
              @click="clear"
            >
              <UiIcon name="close" :size="15" />
            </button>
          </label>
          <button type="button" class="quiet directory-close" @click="close">
            <UiIcon name="close" :size="18" /> Close
          </button>
        </div>
        <div
          v-if="tally"
          ref="results"
          class="directory-body"
          @focusin="describe"
          @focusout="result = ''"
        >
          <template v-for="part in parts" :key="part">
            <div v-if="part === 'routes' && count" class="directory-groups">
              <div v-for="{ group, matches: routes } in matches" :key="group">
                <h2>{{ group }}</h2>
                <ul>
                  <li v-for="link in routes" :key="link.label">
                    <a
                      :href="link.href"
                      :class="{ 'lit-result': first === link.label }"
                      :aria-current="link.current ? 'page' : undefined"
                      :aria-keyshortcuts="
                        numbers.includes(link.label)
                          ? `Alt+${numbers.indexOf(link.label) + 1}`
                          : undefined
                      "
                    >
                      <StationMark :label="link.label" />
                      {{ link.label }}
                      <!-- The style writes the keys, so the text of a link stays its name. -->
                      <UiIcon v-if="link.current" name="bearing" :size="17" />
                      <kbd
                        v-else-if="numbers.includes(link.label)"
                        class="route-key"
                        aria-hidden="true"
                        :data-keys="`Alt ${numbers.indexOf(link.label) + 1}`"
                      ></kbd>
                      <UiIcon v-else class="route-arrow" name="right" :size="16" />
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <section
              v-else-if="part === 'log'"
              class="directory-items directory-places"
              aria-label="Your tools"
            >
              <ul>
                <li>
                  <button
                    type="button"
                    data-verb="Open"
                    :class="{ 'lit-result': first === 'tool:log' }"
                    @click="openLog"
                  >
                    <StationMark label="Notes" :size="28" />
                    <span>
                      <span class="found">Personal Notes</span>
                      <small>A private notebook on this device</small>
                    </span>
                    <span class="item-end">
                      <span class="item-go">Open <UiIcon name="right" :size="16" /></span>
                    </span>
                  </button>
                </li>
              </ul>
            </section>
            <section
              v-else-if="part === 'places' && grounds.length"
              class="directory-items directory-places"
              aria-label="Locations on this page"
            >
              <h2>Locations on this page</h2>
              <ul>
                <li v-for="place in grounds" :key="place.label">
                  <button
                    type="button"
                    data-verb="Go there"
                    :class="{ 'lit-result': first === 'place:' + place.label }"
                    @click="jump(place.label)"
                  >
                    <WorldMark v-if="gear" :place="gear.placeFace(place.label)" :size="28" />
                    <span>
                      <span class="found"><FoundText :text="place.label" :query="query" /></span>
                      <small>
                        {{ place.keys.length }} {{ place.keys.length === 1 ? 'item' : 'items' }}
                        <span v-if="place.warnings" class="item-warning">
                          <UiIcon name="warning" :size="15" />{{ place.warnings }}
                          {{ place.warnings === 1 ? 'warning' : 'warnings' }}
                        </span>
                      </small>
                    </span>
                    <span class="item-end">
                      <span class="item-go">Go there <UiIcon name="right" :size="16" /></span>
                    </span>
                  </button>
                </li>
              </ul>
            </section>
            <section
              v-else-if="part === 'items' && equipment.length"
              class="directory-items"
              aria-label="Items on this page"
            >
              <h2>
                Items on this page
                <span v-if="equipment.length > 8">First 8 of {{ equipment.length }}</span>
              </h2>
              <ul>
                <li v-for="item in equipment.slice(0, 8)" :key="item.key">
                  <button
                    type="button"
                    :class="{ 'lit-result': first === item.key }"
                    @click="locate(item.key)"
                  >
                    <span class="thumb">
                      <ItemPortrait
                        v-if="gear && item.artwork"
                        :item="item"
                        :paint="gear.paint"
                        thumbnail
                      />
                      <StationMark v-else label="Items" />
                    </span>
                    <span>
                      <span class="found"><FoundText :text="item.name" :query="query" /></span>
                      <small>
                        <span><FoundText :text="item.type" :query="query" /></span>
                        <span v-if="placeOf(item)" class="item-place">
                          <WorldMark
                            v-if="gear"
                            :place="gear.placeFace(placeOf(item))"
                            :size="15"
                          />
                          <span
                            ><FoundText :text="placesOf(item).join(', ')" :query="query"
                          /></span>
                        </span>
                        <!-- A match in a line that isn't shown here would look like a mistake. -->
                        <span v-if="hiddenMatch(item, placesOf(item), query)"
                          ><FoundText
                            :text="hiddenMatch(item, placesOf(item), query)"
                            :query="query"
                        /></span>
                        <span
                          v-for="line in item.status.filter((status) => status.warning)"
                          :key="line.text"
                          class="item-warning"
                        >
                          <UiIcon name="warning" :size="15" />
                          <span class="key-name">Warning</span>{{ line.text }}
                        </span>
                      </small>
                    </span>
                    <span class="item-end">
                      <span v-if="item.selected" class="item-selected">
                        <UiIcon name="check" :size="15" /> Selected
                      </span>
                      <span class="item-go">Inspect <UiIcon name="right" :size="16" /></span>
                    </span>
                  </button>
                </li>
              </ul>
            </section>
          </template>
        </div>
        <p v-else-if="query" class="directory-empty" role="status">
          {{ items?.length ? 'No matching destinations or items.' : 'No matching destinations.' }}
          <button type="button" class="quiet" @click="clear">Clear search</button>
        </p>
        <p v-else class="directory-empty" role="status">
          No shortcuts available. Use the game menu.
        </p>

        <div class="directory-hint">
          <span v-if="tally" role="status">{{ tally }}</span>
          <span v-if="tally"
            ><kbd
              ><UiIcon name="down" :size="13" class="up-key" /><span class="key-name">Up</span></kbd
            ><kbd><UiIcon name="down" :size="13" /><span class="key-name">Down</span></kbd>
            Move</span
          >
          <span v-if="tally && verb"><kbd>Enter</kbd> {{ verb }}</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </nav>
    </dialog>
  </div>
</template>
