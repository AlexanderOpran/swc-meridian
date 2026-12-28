<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import GearCard from './GearCard.vue'
import { excess, placesFor, sectionsOf, type EquipmentModel, type Gear } from './model'

const props = defineProps<{
  model: EquipmentModel
  shown: readonly Gear[]
  held: Gear | null
  checked: ReadonlySet<number>
  sight: Gear | null
  /** The one whose details are open. */
  reading: number | null
}>()
const emit = defineEmits<{
  pick: [gear: Gear, event: MouseEvent]
  check: [gear: Gear]
  read: [gear: Gear, key: HTMLElement]
  sight: [gear: Gear | null]
}>()
const list = useTemplateRef<HTMLElement>('list')
const sections = computed(() => sectionsOf(props.shown))

const reach = (key: number) => list.value?.querySelector<HTMLElement>(`[data-gear="${key}"]`)
function focus(key: number) {
  nextTick(() => {
    const card = reach(key) ?? list.value?.querySelector<HTMLElement>('[data-gear]')
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }).catch(reportError)
}
/** Scrolls a card out from under the dock, which appears with the first check. */
function reveal(key: number) {
  nextTick(() => {
    reach(key)?.closest('li')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }).catch(reportError)
}
defineExpose({ focus, reveal })
</script>

<template>
  <div ref="list" class="racks">
    <section
      v-for="section in sections"
      :key="section.name"
      class="rack"
      :aria-label="section.name || undefined"
    >
      <h3 v-if="section.name">
        {{ section.name }} <span class="rack-count">{{ section.gear.length }}</span>
      </h3>
      <ul>
        <GearCard
          v-for="gear in section.gear"
          :key="gear.key"
          :gear="gear"
          :held="gear.key === held?.key"
          :shut="!!held && gear.key !== held.key && gear.container"
          :checked="checked.has(gear.key)"
          :sighted="sight?.key === gear.key"
          :read="reading === gear.key"
          :fits="placesFor(model.slots, gear)"
          :over="excess(model, gear)"
          @pick="emit('pick', gear, $event)"
          @check="emit('check', gear)"
          @read="emit('read', gear, $event)"
          @sight="emit('sight', $event)"
        />
      </ul>
    </section>
  </div>
</template>
