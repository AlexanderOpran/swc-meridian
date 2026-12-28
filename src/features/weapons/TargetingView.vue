<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import EmptyView from '../screens/EmptyView.vue'
import { useScreenKeys } from '../screens/keys'
import LockBar from './LockBar.vue'
import RangeLine from './RangeLine.vue'
import TargetCard from './TargetCard.vue'
import { matching, orders, sorted, type Order, type Target, type TargetingModel } from './model'

const props = defineProps<{ model: TargetingModel }>()
const view = useTemplateRef<HTMLElement>('view')
const query = ref('')
const order = ref<Order>('listed')
const aim = ref<number | null>(null)

// A checkbox changes no markup, so no observer reports it. Read them again after every press.
const checks = shallowRef<ReadonlySet<number>>(new Set())
const friendlies = ref(false)
function look() {
  checks.value = new Set(
    props.model.targets.filter(({ check }) => check.isOn()).map(({ key }) => key),
  )
  friendlies.value = !!props.model.friendlies?.isOn()
}
watch(() => props.model, look, { immediate: true })
/** The target that the last press chose. Only its card plays the lock animation. */
const fresh = ref<number | null>(null)
function press(run: () => void) {
  const before = checks.value
  run()
  look()
  fresh.value = Array.from(checks.value).find((key) => !before.has(key)) ?? null
}
/** Cleared after the animation, or a card that changes its place would play it again. */
function settle({ animationName }: AnimationEvent) {
  if (animationName === 'sweep') fresh.value = null
}

const locked = computed(() => props.model.targets.filter(({ key }) => checks.value.has(key)))
/** Chosen targets stay visible even if the page hides their rows. */
const present = computed(() =>
  props.model.targets.filter(({ key, shown }) => shown || checks.value.has(key)),
)
const hidden = computed(() => props.model.targets.length - present.value.length)
const hiddenFriends = computed(
  () => props.model.targets.filter((one) => one.friendly && !present.value.includes(one)).length,
)
/** Hidden friendlies count too, so the field doesn't come and go with Show friendlies. */
const searching = computed(() => props.model.targets.length > 6)
const shown = computed(() =>
  sorted(matching(present.value, searching.value ? query.value : ''), order.value),
)
const away = computed(() => {
  const seen = new Set(shown.value.map(({ key }) => key))
  return new Set(locked.value.map(({ key }) => key).filter((key) => !seen.has(key)))
})

const find = (selector: string) => view.value?.querySelector<HTMLElement>(selector) ?? null
const checkOf = (key: number) => find(`[data-target="${key}"] .check-key`)
const later = (run: () => void) => {
  nextTick(run).catch(reportError)
}

function show({ key }: Target) {
  if (away.value.has(key)) query.value = ''
  later(() => {
    const check = checkOf(key)
    check?.closest('.target')?.scrollIntoView({ block: 'center' })
    check?.focus({ preventScroll: true })
  })
}
/** The pressed key disappears with its token, so the focus moves to the next one or to the card. */
function release(target: Target) {
  const at = locked.value.indexOf(target)
  press(target.check.press)
  later(() => {
    const crosses = view.value?.querySelectorAll<HTMLElement>('.release') ?? []
    const next = crosses[Math.min(at, crosses.length - 1)] ?? checkOf(target.key)
    next?.focus({ preventScroll: true })
  })
}
function clear() {
  const [first] = locked.value
  if (props.model.clear) press(props.model.clear.press)
  later(() => {
    if (!checks.value.size && first) checkOf(first.key)?.focus({ preventScroll: true })
  })
}

/** The same control on the next card in the direction of the arrow key. */
function step(from: HTMLElement, key: string): HTMLElement | null {
  const here = from.closest('.target')
  const cards = Array.from(view.value?.querySelectorAll('.target') ?? [])
  if (!here) return null
  let next = cards[cards.indexOf(here) + (key === 'ArrowRight' ? 1 : -1)]
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const way = key === 'ArrowDown' ? 1 : -1
    const at = here.getBoundingClientRect()
    const far = (card: Element) => {
      const box = card.getBoundingClientRect()
      return Math.abs(box.top - at.top) + 2 * Math.abs(box.left - at.left)
    }
    next = cards
      .filter((card) => (card.getBoundingClientRect().top - at.top) * way > 1)
      .toSorted((a, b) => far(a) - far(b))[0]
  }
  return (
    next?.querySelector<HTMLElement>(from.matches('.act') ? '.act' : '.check-key') ??
    next?.querySelector<HTMLElement>('.check-key') ??
    null
  )
}
useScreenKeys((event) => {
  const { key } = event
  if (key === 'Escape' && query.value) {
    query.value = ''
    event.preventDefault()
    return
  }
  const [from] = event.composedPath()
  if (!/^Arrow(?:Up|Down|Left|Right)$/u.test(key) || !(from instanceof HTMLElement)) return
  if (event.altKey || event.ctrlKey || event.metaKey || !from.closest('.target')) return
  event.preventDefault()
  step(from, key)?.focus()
})
</script>

<template>
  <div ref="view" class="targeting">
    <section
      class="sights"
      :class="{ lone: present.length < 3 && !searching }"
      aria-labelledby="targets-name"
    >
      <header class="sights-head">
        <h2 id="targets-name" class="figure">
          <b class="figure-value">{{ shown.length }}</b
          ><template v-if="shown.length < present.length"> of {{ present.length }}</template>
          {{ present.length === 1 ? 'target' : 'targets' }}
        </h2>
        <label v-if="searching" class="text-field"
          ><UiIcon name="search" :size="16" /><span class="spoken">Find a target</span
          ><input v-model="query" type="search" autocomplete="off" placeholder="Name, type, owner"
        /></label>
        <span v-if="model.friendlies" class="friendlies">
          <button
            class="key"
            type="button"
            :aria-pressed="friendlies"
            :title="model.friendlies.note || undefined"
            :disabled="!model.friendlies.enabled"
            @click="press(model.friendlies.press)"
          >
            {{ model.friendlies.label }}
          </button>
          <span v-if="hiddenFriends">{{ hiddenFriends }} hidden</span>
        </span>
        <button
          v-if="searching && shown.length < present.length"
          class="quiet show-all"
          type="button"
          @click="query = ''"
        >
          Show all
        </button>
        <div v-if="present.length > 2" class="order" role="group" aria-label="Order">
          <button
            v-for="entry in orders"
            :key="entry.value"
            class="key"
            type="button"
            :title="entry.note"
            :aria-pressed="order === entry.value"
            @click="order = entry.value"
          >
            {{ entry.label }}
          </button>
        </div>
      </header>
      <RangeLine :targets="shown" :locked="checks" :fresh="fresh" :aim="aim" />
    </section>
    <p v-if="present.length && hidden > hiddenFriends" class="aside">
      The filter on the original page hides {{ hidden - hiddenFriends }} more.
    </p>
    <ul
      v-if="shown.length"
      class="targets"
      :class="{ few: shown.length < 3 }"
      @animationend="settle"
    >
      <TargetCard
        v-for="target in shown"
        :key="target.key"
        :target="target"
        :locked="checks.has(target.key)"
        :fresh="target.key === fresh"
        :sole="present.length === 1"
        @press="press"
        @aim="aim = $event ? target.key : null"
      />
    </ul>
    <EmptyView v-else-if="present.length" mark="Weapons Targeting" :lines="['Nothing matches.']">
      <button class="secondary" type="button" @click="query = ''">Show all</button>
    </EmptyView>
    <EmptyView
      v-else
      mark="Weapons Targeting"
      :lines="model.remarks.length ? model.remarks : ['The page lists no targets.']"
    />
    <LockBar
      v-if="locked.length"
      :class="{ rising: fresh !== null && locked.length === 1 }"
      :locked="locked"
      :away="away"
      :status="model.status"
      :attack="model.attack"
      :clear="model.clear"
      @show="show"
      @release="release"
      @clear="clear"
      @fire="model.attack && press(model.attack.press)"
    />
  </div>
</template>
