<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import BrandMark from '../ui/BrandMark.vue'
import InventoryTools from '../features/inventory/InventoryTools.vue'
import ShipInspector from '../features/inventory/ShipInspector.vue'
import ShipParticulars from '../features/inventory/ShipParticulars.vue'
import { floatBeside } from './floating'
import type { InventoryController } from './inventory'
import type { Panels } from './page'

const props = defineProps<{
  panels: Panels
  inventory: InventoryController | null
  tools: boolean
  opening: boolean
  failed: boolean
}>()
const emit = defineEmits<{ log: [event: MouseEvent] }>()
const view = computed(() => props.inventory?.state.value)
const panel = useTemplateRef<HTMLDivElement>('panel')
const anchor = computed(() => view.value?.anchor)

watch(
  [panel, anchor],
  ([element, trigger], _, cleanup) => {
    if (!element || !trigger || !props.inventory) return
    cleanup(floatBeside(trigger, element, props.inventory.dismiss))
  },
  { flush: 'post' },
)

// Opening the details reuses the popover of the preview. Stepping
// to another ship must not move the focus.
watch(
  [panel, () => !!view.value?.active, () => view.value?.compact],
  ([element, expanded], [previous, wasExpanded]) => {
    if (!element || !expanded) return
    // When the layout changes, move the focus only if it was lost with the old close button.
    if (previous && wasExpanded && document.activeElement !== document.body) return
    element.querySelector<HTMLButtonElement>('.return-to-list')?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <Teleport v-if="panels.brand" :to="panels.brand"><BrandMark /></Teleport>
  <Teleport v-if="panels.filters && inventory && view" :to="panels.filters">
    <InventoryTools :view="view" @filter="inventory.filter" />
  </Teleport>
  <Teleport v-if="panels.detail && inventory && view?.anchor" :to="panels.detail">
    <div
      ref="panel"
      popover="manual"
      class="floating-detail fleet-detail"
      :role="view.preview ? 'tooltip' : undefined"
      @pointerleave="inventory.leavePreview(view.anchor)"
    >
      <ShipParticulars v-if="view.preview" :ship="view.preview" preview />
      <ShipInspector
        v-else-if="view.active"
        :ship="view.active"
        :ships="view.visible"
        :compact="view.compact"
        :paint="inventory.paint"
        :tools="tools"
        :opening="opening"
        :failed="failed"
        @step="inventory.step"
        @close="inventory.dismiss()"
        @log="emit('log', $event)"
      />
    </div>
  </Teleport>
</template>
