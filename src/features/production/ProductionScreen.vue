<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { useScreenKeys } from '../screens/keys'
import { listed } from '../screens/words'
import AddProject from './AddProject.vue'
import FrontWords from './FrontWords.vue'
import LineList from './LineList.vue'
import { covered, drawdown, shown, type ProductionModel } from './model'
import ProjectDock from './ProjectDock.vue'
import SlipBay from './SlipBay.vue'
import StoreBars from './StoreBars.vue'
import StoreGlasses from './StoreGlasses.vue'
import WorkIcon from './WorkIcon.vue'

const props = defineProps<{ model: ProductionModel }>()
const chosen = ref<number | null>(null)
const aim = ref<number | null>(null)
const adding = ref(false)
const list = useTemplateRef<{
  focus: (key: number, index?: number) => void
  reveal: (key: number) => void
}>('list')
const add = useTemplateRef<{ focus: () => void }>('add')

const queue = computed(() => props.model.queue)
const line = computed(() => [props.model.front ?? { name: '', needs: [] }, ...queue.value])
const stores = computed(() => shown(props.model.stores))
const draws = computed(() =>
  drawdown(stores.value, [...line.value, props.model.add ?? { needs: [] }]),
)
/** False when no project lists its needs, because then nothing can be said about the materials. */
const asked = computed(() => line.value.some(({ needs }) => needs.length))
const waiting = computed(() => draws.value.slice(1, -1))
const reach = computed(() => covered(waiting.value))
/** Index of the first project that lacks a material. */
const stop = computed(() => waiting.value.findIndex((row) => row.some((draw) => draw.short > 0)))
/** True when the first project that isn't covered needs a material that the page doesn't list. */
const guess = computed(() => waiting.value[reach.value]?.some((draw) => draw.unknown) ?? false)
const running = computed(() => props.model.flow === 'running')
/** The first material to run out and the project that lacks it. */
const dry = computed(() => {
  const row = draws.value.slice(0, -1).findIndex((all) => all.some((draw) => draw.short > 0))
  const store = stores.value[draws.value[row]?.findIndex((draw) => draw.short > 0) ?? -1]
  const at = line.value[row]
  return store && at ? { store: store.name, project: at.name } : null
})
/** Needed materials that the page doesn't list. */
const unlisted = computed(() =>
  listed(
    stores.value
      .filter((_, index) => draws.value.slice(0, -1).some((row) => row[index]?.unknown))
      .map(({ name }) => name),
  ),
)

const project = computed(() => queue.value.find(({ key }) => key === chosen.value) ?? null)
const place = computed(() => queue.value.findIndex(({ key }) => key === chosen.value))
let last = 0
watch(
  () => [chosen.value, place.value] as const,
  async ([key, index], [before]) => {
    if (key === null) return
    if (index < 0) {
      // The project was deleted or has started.
      chosen.value = null
      list.value?.focus(key, last)
      return
    }
    last = index
    await nextTick()
    if (key === before || before === null) list.value?.reveal(key)
  },
)
function choose(key: number) {
  adding.value = false
  if (chosen.value === key) close()
  else chosen.value = key
}
function close() {
  const key = chosen.value
  chosen.value = null
  if (key !== null) list.value?.focus(key, last)
}

const refusal = computed(() =>
  adding.value && props.model.notice?.warning ? props.model.notice : null,
)
/** A form shows a warning beside its own fields, so it isn't repeated here. */
const toast = computed(() => {
  const { notice, front } = props.model
  const inside = notice?.warning && (front?.form ?? project.value?.form ?? refusal.value)
  return inside ? null : notice
})

useScreenKeys((event) => {
  if (event.key !== 'Escape') return
  const { abort, front } = props.model
  if (abort?.question) abort.question.no.press()
  else if (front?.form?.cancel) front.form.cancel.press()
  else if (project.value?.form?.cancel) project.value.form.cancel.press()
  else if (project.value) close()
  else return
  event.preventDefault()
})
</script>

<template>
  <div class="works" :class="[model.flow, { bare: !queue.length, many: stores.length > 5 }]">
    <span class="hall"></span>
    <span class="slip"></span>
    <SlipBay :front="model.front" :flow="model.flow" />
    <FrontWords :model="model" />
    <header v-if="queue.length" class="line-head">
      <h2>Next in line</h2>
      <p v-if="dry" class="line-word dry">
        <UiIcon name="warning" :size="16" />{{ dry.store }} runs out at <b>{{ dry.project }}</b>
      </p>
      <p v-else-if="unlisted" class="line-word unlisted">
        <WorkIcon name="unlisted" :size="16" />The stores don’t list {{ unlisted }}
      </p>
      <p v-else-if="asked" class="line-word">
        <UiIcon name="check" :size="16" />Materials cover all of it
      </p>
      <button v-if="model.add" class="key" type="button" @click="add?.focus()">
        <UiIcon name="plus" :size="16" />Add<span class="spoken"> a project</span>
      </button>
    </header>
    <span v-if="queue.length" class="rails" :style="{ '--reach': reach, '--stop': stop }"
      ><i v-if="running"></i><em v-if="guess && running && stop !== reach"></em
      ><b v-if="stop >= 0 && running"></b
    ></span>
    <LineList
      v-if="queue.length"
      ref="list"
      :queue="queue"
      :stores="stores"
      :draws="waiting"
      :chosen="chosen"
      @choose="choose"
      @aim="aim = $event"
    />
    <StoreBars
      v-if="stores.length"
      :stores="stores"
      :draws="draws.slice(0, -1)"
      :link="model.materials"
    />
    <AddProject
      v-if="model.add"
      ref="add"
      :form="model.add"
      :place="queue.length + 1"
      :room="[model.count, model.crew].filter(Boolean).join(', ')"
      :notice="refusal"
      @saved="adding = true"
    />
    <p v-else-if="model.full" class="full">{{ model.full }}</p>
    <StoreGlasses
      v-if="stores.length"
      :stores="stores"
      :draws="draws"
      :drafted="!!model.add?.needs.length"
      :aim="aim ?? (place < 0 ? null : place)"
      :link="model.materials"
    />
    <div class="dock-rail">
      <p
        v-if="toast"
        :key="toast.text"
        class="answer"
        :class="{ warning: toast.warning }"
        aria-hidden="true"
      >
        <UiIcon :name="toast.warning ? 'warning' : 'check'" :size="16" />{{ toast.text }}
      </p>
      <ProjectDock
        v-if="project"
        :project="project"
        :place="place + 1"
        :total="queue.length"
        :notice="model.notice"
        :answer="toast"
        @close="close"
      />
    </div>
  </div>
</template>
