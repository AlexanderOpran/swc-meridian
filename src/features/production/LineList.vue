<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { amount, type Draw, type Project, type Store } from './model'
import { listed } from '../screens/words'
import WorkIcon from './WorkIcon.vue'

const props = defineProps<{
  queue: readonly Project[]
  stores: readonly Store[]
  /** One row per project of the queue. */
  draws: readonly (readonly Draw[])[]
  chosen: number | null
}>()
const emit = defineEmits<{ choose: [key: number]; aim: [row: number | null] }>()
const list = useTemplateRef<HTMLElement>('list')
const cursor = ref(0)

const rows = computed(() =>
  props.queue.map((project, index) => {
    const missing = props.stores.flatMap(({ name, unit }, store) => {
      const short = props.draws[index]?.[store]?.short ?? 0
      return short ? [`${amount(short)} ${unit} of ${name}`] : []
    })
    const unlisted = props.stores.flatMap(({ name }, store) =>
      props.draws[index]?.[store]?.unknown ? [name] : [],
    )
    const order = (name: string) => props.stores.findIndex((store) => store.name === name)
    const needs = project.needs
      .toSorted((one, other) => order(one.name) - order(other.name))
      .map((need) => `${need.name} ${amount(need.amount)}`)
    // The time it takes stands in for an end that the page can't give yet.
    const state = project.due ? `Done ${project.due}` : project.takes && `Takes ${project.takes}`
    const rest = [
      project.workers,
      project.takes && (missing.length || project.due) ? `takes ${project.takes}` : '',
    ]
    return {
      project,
      missing,
      unlisted: listed(unlisted),
      state,
      rest: rest.filter(Boolean).join(', '),
      needs: listed(needs),
    }
  }),
)
const stop = computed(() =>
  props.queue.some(({ key }) => key === cursor.value) ? cursor.value : props.queue[0]?.key,
)

/** Back to the same height in the line, even when the project itself has gone. */
function focus(key: number, index = 0) {
  nextTick(() => {
    const target =
      props.queue.find((project) => project.key === key) ?? props.queue[index] ?? props.queue.at(-1)
    if (!target) return
    cursor.value = target.key
    const row = list.value?.querySelector<HTMLElement>(`[data-row="${target.key}"]`)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'nearest' })
  }).catch(reportError)
}
function reveal(key: number) {
  list.value?.querySelector(`[data-row="${key}"]`)?.scrollIntoView({ block: 'nearest' })
}
defineExpose({ focus, reveal })

function walk(event: KeyboardEvent, project: Project, index: number) {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return
  const last = props.queue.length - 1
  if (event.altKey) {
    const move = { ArrowUp: project.earlier, ArrowDown: project.later }[event.key]
    if (move === undefined) return
    event.preventDefault()
    move?.press()
    focus(project.key)
    return
  }
  const to = {
    ArrowDown: Math.min(last, index + 1),
    ArrowUp: Math.max(0, index - 1),
    Home: 0,
    End: last,
  }[event.key]
  const next = to === undefined ? undefined : props.queue[to]
  if (!next) return
  event.preventDefault()
  focus(next.key)
}
function reach(key: number, index: number) {
  cursor.value = key
  emit('aim', index)
}
</script>

<template>
  <div ref="list" class="queue">
    <TransitionGroup name="pallet" tag="ol" aria-label="Next in line">
      <li
        v-for="({ project, missing, unlisted, state, rest, needs }, index) in rows"
        :key="project.key"
      >
        <button
          class="waiting"
          type="button"
          :class="{ chosen: chosen === project.key, dry: missing.length }"
          :data-row="project.key"
          :tabindex="stop === project.key ? 0 : -1"
          :aria-expanded="chosen === project.key"
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          @click="emit('choose', project.key)"
          @focus="reach(project.key, index)"
          @blur="emit('aim', null)"
          @pointerenter="emit('aim', index)"
          @pointerleave="emit('aim', null)"
          @keydown="walk($event, project, index)"
        >
          <span class="pallet">
            <span class="pallet-number">{{ index + 1 }}</span>
            <ArtCanvas class="pallet-art" :paint="project.paint" />
            <UiIcon class="pallet-arrow" name="right" :size="16" />
          </span>
          <span class="waiting-what">
            <strong class="waiting-name">{{ project.name }}</strong>{{ ' '
            }}<span class="waiting-facts">{{ project.quantity }}</span>
          </span>
          <span class="waiting-state">
            <span v-if="missing.length" class="waiting-short"
              ><UiIcon name="warning" :size="14" /><span
                >{{ missing[0] }} missing<template v-if="missing.length > 1"
                  >, {{ missing.length - 1 }} more</template
                ></span
              ></span
            >
            <b v-else-if="state">{{ state }}</b>
            <span v-if="unlisted" class="waiting-open"
              ><WorkIcon name="unlisted" :size="14" />{{ unlisted }} not listed</span
            >
            <span v-if="needs" class="spoken">needs {{ needs }}, </span>
            <span v-if="rest" class="waiting-facts">{{ rest }}</span>
          </span>
        </button>
      </li>
    </TransitionGroup>
  </div>
</template>
