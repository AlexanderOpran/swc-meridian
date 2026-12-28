<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch,
  watchPostEffect,
} from 'vue'
import type { ItemsController } from '../../integration/items'
import UiIcon from '../../ui/UiIcon.vue'
import ItemComparison from './ItemComparison.vue'
import ItemPortrait from './ItemPortrait.vue'
import WorldMark from './WorldMark.vue'
import { needsAttention, placeOf } from './locations'

const props = defineProps<{
  controller: ItemsController
  tools: boolean
  opening: boolean
}>()
defineEmits<{ log: [event: MouseEvent] }>()

const view = computed(() => props.controller.state.value)
const notice = computed(() => props.controller.notice.value)
const gear = computed(() => view.value.selected)
const away = computed(() => props.controller.away.value)
const absent = computed(() => Math.max(view.value.hiddenChecks, away.value.length))
/** All items that an action would affect, on this page or not. */
const total = computed(() => gear.value.length + absent.value)
/** The game reports checks on rows that it removed from this page. Only its notice counts those. */
const partial = computed(() => !!notice.value.text && !absent.value)
/** True when the names in the tray already say what the game's notice says. */
const explained = computed(
  () =>
    !notice.value.review &&
    away.value.length > 0 &&
    notice.value.text.match(/\d+/)?.[0] === String(away.value.length),
)
const strip = useTemplateRef<HTMLElement>('strip')

// Width available to the tokens. When names don't fit, the older tokens shrink to their picture.
const room = ref(Infinity)
const packed = computed(() => gear.value.length + away.value.length > room.value)
watchPostEffect((cleanup) => {
  const list = strip.value
  if (!list || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(([entry]) => {
    if (entry) room.value = Math.max(1, Math.floor((entry.contentRect.width + 7) / (148 + 7)))
  })
  observer.observe(list)
  cleanup(() => observer.disconnect())
})

// Mark a token when the game changed its item.
watch(props.controller.changed, (keys) => {
  if (!window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return
  for (const token of strip.value?.querySelectorAll<HTMLElement>('[data-key]') ?? [])
    if (keys.includes(Number(token.dataset.key)))
      token.animate?.([{ filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }], {
        duration: 700,
        easing: 'ease-out',
      })
})

// Index of a removed token. The next one takes its place and gets the focus.
let follow = -1
function drop(key: number, index: number) {
  follow = props.controller.drop(key) ? index : -1
}
watch(
  () => gear.value.length + away.value.length,
  () => {
    if (follow < 0) return
    const keys = strip.value?.querySelectorAll<HTMLElement>('.drop') ?? []
    keys[Math.min(follow, keys.length - 1)]?.focus({ preventScroll: true })
    follow = -1
  },
  { flush: 'post' },
)

// Counts new checks to replay the highlight. Clearing a check doesn't play it.
const glint = ref(0)
watch(
  () => gear.value.length,
  (now, before) => {
    if (now <= before) return
    glint.value++
    const list = strip.value
    if (list) list.scrollLeft = list.scrollWidth
  },
  { flush: 'post' },
)

function compare(opener: HTMLElement | null) {
  if (view.value.comparing) props.controller.close()
  else if (gear.value.length > 1)
    props.controller.inspect({ kind: 'comparison' }, opener ?? undefined)
}

function press(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) compare(event.currentTarget)
}

function shortcut(event: KeyboardEvent) {
  if (
    event.code !== 'KeyC' ||
    !event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.repeat ||
    event.defaultPrevented ||
    event.isComposing ||
    gear.value.length < 2
  )
    return
  const source = event.composedPath()[0]
  if (
    !(source instanceof HTMLElement) ||
    source.isContentEditable ||
    source.matches('input:not([type="checkbox"]), textarea, select, [role="textbox"]') ||
    source.closest('dialog')
  )
    return
  event.preventDefault()
  compare(source === document.body ? null : source)
}
onMounted(() => document.addEventListener('keydown', shortcut))
onBeforeUnmount(() => document.removeEventListener('keydown', shortcut))
</script>

<template>
  <section class="tray" aria-label="Checked gear">
    <span v-if="glint" :key="glint" class="glint" aria-hidden="true"></span>
    <div class="tally">
      <strong><b>{{ total }}</b> {{ partial ? 'selected in view' : 'selected' }}</strong>
      <span v-if="absent" class="hidden-checks">
        <UiIcon name="warning" :size="15" />{{ absent }} out of view
      </span>
    </div>
    <ul v-if="gear.length || away.length" ref="strip" class="tokens">
      <li
        v-for="(item, index) in away"
        :key="item.key"
        :class="{ slot: packed && gear.length, held: item.held }"
      >
        <span class="token away" :title="item.name + ' is out of view, and still selected'">
          <span class="token-art">
            <ItemPortrait v-if="item.artwork" :item="item" :paint="controller.paint" thumbnail />
          </span>
          <span class="token-name">{{ item.name }}</span>
          <span class="token-place">Out of view</span>
        </span>
        <button
          v-if="item.held"
          type="button"
          class="drop"
          :aria-label="'Deselect ' + item.name"
          :title="'Deselect ' + item.name"
          @click="drop(item.key, index)"
        >
          <UiIcon name="close" :size="13" />
        </button>
      </li>
      <li
        v-for="(item, index) in gear"
        :key="item.key"
        :class="{ slot: packed && index < gear.length - 1 }"
      >
        <button
          type="button"
          :data-key="item.key"
          class="token"
          :class="{ attention: needsAttention(item) }"
          :title="'Find ' + item.name"
          @click="controller.locate(item.key)"
          @pointerenter="controller.sight(item.key)"
          @pointerleave="controller.sight(null)"
          @focus="controller.sight(item.key)"
          @blur="controller.sight(null)"
        >
          <span class="token-art">
            <ItemPortrait v-if="item.artwork" :item="item" :paint="controller.paint" thumbnail />
          </span>
          <span class="token-name"><span class="spoken">Find </span>{{ item.name }}</span>
          <span class="token-place">
            <WorldMark :place="controller.placeFace(placeOf(item))" :size="15" />
            <span>{{ placeOf(item) || 'Location unavailable' }}</span>
          </span>
        </button>
        <!-- One press clears one check, on the game's own checkbox. -->
        <button
          type="button"
          class="drop"
          :aria-label="'Deselect ' + item.name"
          :title="'Deselect ' + item.name"
          @click="drop(item.key, away.filter(({ held }) => held).length + index)"
        >
          <UiIcon name="close" :size="13" />
        </button>
      </li>
    </ul>
    <div class="tray-actions">
      <button
        type="button"
        class="primary compare"
        :disabled="gear.length < 2"
        :aria-expanded="view.comparing"
        aria-haspopup="dialog"
        aria-keyshortcuts="Alt+C"
        title="Compare checked items (Alt+C)"
        @click="press"
      >
        <UiIcon name="compare" :size="17" />
        <span v-if="gear.length > 1">
          Compare {{ gear.length }}<span class="spoken"> items</span>
        </span>
        <span v-else-if="gear.length && total > gear.length">Only 1 in view</span>
        <span v-else>Check one more<span class="spoken"> to compare</span></span>
        <kbd v-if="gear.length > 1" aria-hidden="true">Alt C</kbd>
      </button>
      <button
        v-if="controller.tucked.value"
        type="button"
        class="secondary to-actions"
        :aria-expanded="controller.unfolded.value"
        @click="controller.openActions()"
      >
        Actions <UiIcon name="down" :size="15" />
      </button>
    </div>
    <p v-if="notice.text && !explained" class="notice">
      <UiIcon name="warning" :size="15" />
      <span>{{ notice.text }}</span>
      <button v-if="notice.review" type="button" class="quiet" @click="notice.review()">
        Review game notice
      </button>
    </p>
  </section>
  <ItemComparison
    v-if="view.comparing"
    :controller="controller"
    :tools="tools"
    :opening="opening"
    @log="$emit('log', $event)"
  />
</template>
