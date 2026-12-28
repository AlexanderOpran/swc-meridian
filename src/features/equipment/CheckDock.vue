<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { Notice } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import type { Action, Gear } from './model'

const props = defineProps<{
  checked: readonly Gear[]
  shown: readonly Gear[]
  action: Action | null
  /** Shown here while the hand has no place of its own. */
  answer: Notice | null
}>()
const emit = defineEmits<{ find: [gear: Gear]; drop: [gear: Gear]; run: [] }>()
const strip = useTemplateRef<HTMLElement>('strip')

const visible = computed(() => new Set(props.shown.map(({ key }) => key)))
const away = computed(() => props.checked.filter(({ key }) => !visible.value.has(key)))
/** Those that the list doesn't show come first. They are easy to forget. */
const tokens = computed(() => [
  ...away.value,
  ...props.checked.filter(({ key }) => visible.value.has(key)),
])

// The page keeps a choice to itself. Read it again with every answer.
const chosen = ref('')
watch(
  () => props.action,
  (action) => (chosen.value = action?.chosen() ?? ''),
  { immediate: true },
)
const choice = computed(() => props.action?.choices.find(({ value }) => value === chosen.value))
/** Several cards become one, and nothing on the page takes that back. */
const lasting = computed(() => /\bmerge/iu.test(choice.value?.label ?? ''))
function choose(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  props.action?.choose(event.target.value)
  chosen.value = props.action?.chosen() ?? ''
}

function run() {
  props.action?.run.press()
  emit('run')
}

// The next token takes the place of the one that left, and the keyboard follows it.
let follow = -1
function drop(gear: Gear, index: number) {
  follow = index
  emit('drop', gear)
}
watch(
  () => props.checked.length,
  () => {
    if (follow < 0) return
    const ways = strip.value?.querySelectorAll<HTMLElement>('.drop') ?? []
    ways[Math.min(follow, ways.length - 1)]?.focus({ preventScroll: true })
    follow = -1
  },
  { flush: 'post' },
)
</script>

<template>
  <section class="dock" aria-label="Selected gear">
    <div class="picked">
      <p class="picked-count"><b>{{ checked.length }}</b> selected</p>
      <p v-if="away.length" class="warning">
        <UiIcon name="warning" :size="14" />{{ away.length }} out of view
      </p>
    </div>
    <ul ref="strip" class="tokens">
      <li v-for="(gear, index) in tokens" :key="gear.key">
        <button
          class="token"
          type="button"
          :class="{ away: !visible.has(gear.key) }"
          :title="'Find ' + gear.name"
          @click="emit('find', gear)"
        >
          <span class="token-art"><ArtCanvas :paint="gear.paint" /></span>
          <span class="token-name"><span class="spoken">Find </span>{{ gear.name }}</span>
          <span class="token-type">{{ gear.type }}</span>
        </button>
        <!-- One press on one check, the way it came in. -->
        <button
          class="drop"
          type="button"
          :aria-label="'Deselect ' + gear.name"
          :title="'Deselect ' + gear.name"
          @click="drop(gear, index)"
        >
          <UiIcon name="close" :size="13" />
        </button>
      </li>
    </ul>
    <!-- Not a form. Enter in it sends nothing. -->
    <div v-if="action" class="deed">
      <label class="deed-choice filter-field">
        <span class="spoken">Action for the selected gear</span>
        <select :value="chosen" @change="choose">
          <option v-for="entry in action.choices" :key="entry.value" :value="entry.value">
            {{ entry.label }}
          </option>
        </select>
        <UiIcon name="down" :size="15" />
      </label>
      <!-- The game's own words for what it does. -->
      <p class="deed-note">{{ choice?.note }}</p>
      <button
        class="deed-run"
        type="button"
        :class="lasting ? 'key alarm' : 'primary'"
        :disabled="!action.run.enabled || !choice"
        @click="run"
      >
        {{ action.run.label }}
      </button>
    </div>
    <p v-if="answer" class="answer dock-answer" :class="{ warning: answer.warning }">
      <UiIcon :name="answer.warning ? 'warning' : 'check'" :size="16" />{{ answer.text }}
    </p>
  </section>
</template>
