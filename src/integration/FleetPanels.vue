<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import BrandMark from '../ui/BrandMark.vue'
import InventoryTools from '../features/inventory/InventoryTools.vue'
import ShipInspector from '../features/inventory/ShipInspector.vue'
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

function escape(event: KeyboardEvent) {
  if (event.defaultPrevented || event.key !== 'Escape' || !view.value?.active) return
  const target = event.composedPath()[0]
  if (
    target instanceof Element &&
    target.closest('input, textarea, select, [contenteditable], [role="dialog"]')
  )
    return
  if (
    view.value.compact ||
    (target instanceof Element &&
      (props.panels.detail?.contains(target) ||
        target.closest('[data-meridian-owned]') ||
        target.closest('[data-meridian-ships]')))
  )
    props.inventory?.dismiss()
}

onMounted(() => document.addEventListener('keydown', escape))
onUnmounted(() => document.removeEventListener('keydown', escape))
</script>

<template>
  <Teleport v-if="panels.brand" :to="panels.brand"><BrandMark /></Teleport>
  <Teleport v-if="panels.filters && inventory && view" :to="panels.filters">
    <InventoryTools :view="view" @filter="inventory.filter" />
  </Teleport>
  <Teleport v-if="panels.detail && inventory && view?.active" :to="panels.detail">
    <ShipInspector
      :ship="view.active"
      :ships="view.visible"
      :compact="view.compact"
      :paint="inventory.paint"
      :tools="tools"
      :opening="opening"
      :failed="failed"
      @step="inventory.step"
      @close="inventory.dismiss"
      @log="emit('log', $event)"
    />
  </Teleport>
</template>
