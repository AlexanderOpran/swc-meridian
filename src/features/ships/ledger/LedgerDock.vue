<script setup lang="ts" generic="T extends Entry">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch,
  watchPostEffect,
} from 'vue'
import UiIcon from '../../../ui/UiIcon.vue'
import WorldMark from '../../items/WorldMark.vue'
import ArtCanvas from '../../screens/ArtCanvas.vue'
import { count, type Entry, type Field, type GroupAction, type Noun, type Reach } from './model'

// Always in this order: how many. Which ones, each with its own way out. The way out for all of
// them. What happens to them.
const props = defineProps<{
  checked: readonly T[]
  shown: readonly T[]
  action: GroupAction | null
  selectNone: (() => void) | null
  /** A selection that reaches further than this page, in the game's own words. */
  reach: Reach | null
  noun: Noun
  /** An emblem for a place. */
  face: (place: string) => number
}>()
const emit = defineEmits<{ find: [entry: T]; drop: [entry: T] }>()

/** A narrow window shows the action only when it is asked for. */
const open = ref(false)
const dock = useTemplateRef<HTMLElement>('dock')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const visible = computed(() => new Set(props.shown.map((entry) => entry.key)))
const away = computed(() => props.checked.filter((entry) => !visible.value.has(entry.key)))
/** Those that the list doesn't show come first. They are easy to forget. */
const tokens = computed(() => [
  ...away.value,
  ...props.checked.filter((entry) => visible.value.has(entry.key)),
])

const strip = useTemplateRef<HTMLElement>('strip')
const width = ref(800)
watchPostEffect((cleanup) => {
  const list = strip.value
  if (!list || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(([entry]) => {
    if (entry) width.value = entry.contentRect.width
  })
  observer.observe(list)
  cleanup(() => observer.disconnect())
})
/** A named token, one that shows only its picture, and the number of those left out. */
const sizes = { name: 168, card: 34, more: 44 }
/** When names no longer fit, the earlier ones step back to their picture. */
const hand = computed(() => {
  const amount = tokens.value.length
  if (amount * sizes.name <= width.value + 8) return { cards: 0, seen: tokens.value }
  const room = Math.floor((width.value - sizes.name - sizes.more) / sizes.card)
  const cards = Math.max(0, Math.min(amount - 1, room))
  return { cards, seen: tokens.value.slice(0, cards + 1) }
})

// The next token takes the place of the one that left, and the keyboard follows it.
let follow = -1
function drop(entry: T, event: MouseEvent) {
  const ways = [...(strip.value?.querySelectorAll('.drop') ?? [])]
  follow = ways.findIndex((way) => way === event.currentTarget)
  emit('drop', entry)
}
watch(
  () => props.checked.length,
  () => {
    if (follow < 0) return
    const ways = strip.value?.querySelectorAll<HTMLElement>('.drop') ?? []
    const next = ways[Math.min(follow, ways.length - 1)]
    const hold = next ?? strip.value?.querySelector<HTMLElement>('.token')
    hold?.focus({ preventScroll: true })
    follow = -1
  },
  { flush: 'post' },
)

// The page may keep a choice to itself, without a change that Meridian could see.
const chosen = ref('')
watch(
  () => props.action,
  (action) => (chosen.value = action?.chosen() ?? ''),
  { immediate: true },
)
const form = computed(() => {
  const { action } = props
  return (
    !!chosen.value &&
    !!action &&
    (!!action.elsewhere || action.fields.length > 0 || !!action.note || !!action.help)
  )
})

function choose(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  props.action?.choose(event.target.value)
  chosen.value = event.target.value
}
// A property that the page changes tells nobody. Every answer to a press is read once more.
const written = ref(0)
const held = (field: Field) => (written.value < 0 ? '' : field.value())
function fill(field: Field, event: Event) {
  const { target } = event
  if (
    !(target instanceof HTMLInputElement) &&
    !(target instanceof HTMLTextAreaElement) &&
    !(target instanceof HTMLSelectElement)
  )
    return
  const box = target instanceof HTMLInputElement && field.kind === 'check' ? target : null
  field.set(box ? (box.checked ? 'on' : '') : target.value)
  written.value++
  // The page decides what it took. Nothing else may stand here.
  const taken = field.value()
  if (box) box.checked = !!taken
  else if (field.kind !== 'pick' && target.value !== taken) target.value = taken
}
function fold(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  event.preventDefault()
  open.value = false
  toggle.value?.focus()
}
onMounted(() => dock.value?.addEventListener('keydown', fold))
onBeforeUnmount(() => dock.value?.removeEventListener('keydown', fold))
</script>

<template>
  <section ref="dock" class="dock" :class="{ open }" :aria-label="'Selected ' + noun.many">
    <div class="picked">
      <p class="picked-count"><b>{{ checked.length }}</b> <span>selected</span></p>
      <p v-if="away.length" class="picked-away">
        <UiIcon name="warning" :size="14" />{{ away.length }} out of view
      </p>
    </div>
    <p v-if="reach" class="reach" role="status">
      <UiIcon name="check" :size="16" /><span>{{ reach.text }}</span>
      <button v-if="reach.way" class="key" type="button" @click="reach.way.press()">
        {{ reach.way.label }}
      </button>
    </p>
    <ul ref="strip" class="tokens">
      <li
        v-for="(entry, index) in hand.seen"
        :key="entry.key"
        :class="{ card: index < hand.cards }"
      >
        <button
          class="token"
          type="button"
          :class="{ away: !visible.has(entry.key), alarmed: entry.alarms.length }"
          :title="'Find ' + entry.name"
          @click="emit('find', entry)"
        >
          <span class="token-art"><ArtCanvas v-if="entry.art" :paint="entry.art.thumb" /></span>
          <span class="token-name"
            ><span class="spoken">Find </span>{{ entry.name }}<span class="spoken">,</span></span
          >
          <span class="token-place"
            ><template v-if="visible.has(entry.key)"
              ><WorldMark
                v-if="entry.place.length"
                :place="face(entry.place.at(-1) ?? '')"
                :size="15"
              /><span>{{ entry.place.at(-1) ?? 'Place not stated' }}</span></template
            ><template v-else>Out of view</template></span
          >
        </button>
        <!-- One press on one check, the way it came in. -->
        <button
          v-if="index >= hand.cards && entry.check?.enabled"
          class="drop"
          type="button"
          :aria-label="'Deselect ' + entry.name"
          :title="'Deselect ' + entry.name"
          @click="drop(entry, $event)"
        >
          <UiIcon name="close" :size="13" />
        </button>
      </li>
      <li v-if="tokens.length > hand.seen.length" class="more">
        +{{ tokens.length - hand.seen.length }}<span class="spoken"> more</span>
      </li>
    </ul>
    <button v-if="selectNone" class="picked-none key" type="button" @click="selectNone()">
      Clear selection
    </button>
    <button
      v-if="action"
      ref="toggle"
      class="dock-toggle secondary"
      type="button"
      :aria-expanded="open"
      @click="open = !open"
    >
      Action<UiIcon name="down" :size="15" />
    </button>
    <!-- Not a form. Enter in a field of the page does nothing there, so it does nothing here. -->
    <div v-if="action" class="deed">
      <label class="deed-choice">
        <span class="spoken">Action for {{ count(checked.length, noun) }}</span>
        <select :value="chosen" @change="choose">
          <option v-if="!chosen" value="" disabled>{{ action.prompt }}</option>
          <option v-for="choice in action.choices" :key="choice.value" :value="choice.value">
            {{ choice.label }}
          </option>
        </select>
        <UiIcon name="down" :size="15" />
      </label>
      <!-- What the action asks for opens above it. The keys of the dock stay where they are. -->
      <div v-if="form" class="deed-form">
        <p v-if="action.elsewhere" class="deed-note warning">
          <UiIcon name="external" :size="16" />{{ action.elsewhere }}
        </p>
        <template v-else>
          <p v-if="action.note" class="deed-note" :class="{ warning: action.note.warning }">
            <UiIcon v-if="action.note.warning" name="warning" :size="16" />{{ action.note.text }}
          </p>
          <p v-if="action.help" class="deed-note">{{ action.help }}</p>
          <template v-for="field in action.fields" :key="field.key">
            <fieldset v-if="field.kind === 'pick'" class="deed-pick">
              <legend>{{ field.label || 'Choose one' }}</legend>
              <label v-for="option in field.options" :key="option.value" class="view">
                <input
                  class="view-choice"
                  type="radio"
                  :name="'deed ' + field.key"
                  :value="option.value"
                  :checked="held(field) === option.value"
                  :disabled="!field.enabled"
                  @change="fill(field, $event)"
                />
                <span>{{ option.label }}</span>
              </label>
            </fieldset>
            <label v-else :class="'deed-' + field.kind">
              <input
                v-if="field.kind === 'check'"
                type="checkbox"
                data-meridian-check=""
                :checked="!!held(field)"
                :disabled="!field.enabled"
                @change="fill(field, $event)"
              />
              <span>{{ field.label }}</span>
              <input
                v-if="field.kind === 'text'"
                type="text"
                :title="field.hint || undefined"
                :placeholder="field.hint || undefined"
                autocomplete="off"
                :maxlength="field.limit ?? undefined"
                :value="held(field)"
                :disabled="!field.enabled"
                @input="fill(field, $event)"
              />
              <textarea
                v-else-if="field.kind === 'long'"
                rows="3"
                :maxlength="field.limit ?? undefined"
                :value="held(field)"
                :disabled="!field.enabled"
                @input="fill(field, $event)"
              ></textarea>
              <select
                v-else-if="field.kind === 'list'"
                :value="held(field)"
                :disabled="!field.enabled"
                @change="fill(field, $event)"
              >
                <option v-for="option in field.options" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
          </template>
        </template>
      </div>
      <button
        v-if="action.run"
        type="button"
        class="deed-run"
        :class="action.note?.warning ? 'key alarm' : 'primary'"
        :disabled="!action.run.enabled || !chosen || !!action.elsewhere"
        @click="action.run.press()"
      >
        {{ action.run.label }}<small v-if="!reach">{{ ' ' + count(checked.length, noun) }}</small>
      </button>
    </div>
  </section>
</template>
