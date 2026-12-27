<script setup lang="ts">
import { ref } from 'vue'
import BrandMark from '../ui/BrandMark.vue'
import UiIcon from '../ui/UiIcon.vue'
import { includeStudies } from '../build-mode'
import Study from './FleetPanels.vue'
import ItemsDeck from '../features/items/ItemsDeck.vue'
import GameHeader from '../features/shell/GameHeader.vue'
import type { ShellController } from './shell'
import type { ItemsController } from './items'
import type { InventoryController } from './inventory'
import type { Panels } from './page'

const props = defineProps<{
  panels: Panels
  inventory: InventoryController | null
  items: ItemsController | null
  shell: ShellController | null
  tools: boolean
  standalone: boolean
  openLog: () => Promise<void>
}>()

const FleetPanels = includeStudies ? Study : null
const failed = ref(false)
const opening = ref(false)
async function launch(event: MouseEvent) {
  if (!event.isTrusted || opening.value) return
  opening.value = true
  failed.value = false
  try {
    await props.openLog()
  } catch {
    failed.value = true
  } finally {
    opening.value = false
  }
}
</script>

<template>
  <Teleport v-if="shell && panels.bridge" :to="panels.bridge">
    <GameHeader
      :links="shell.links.value"
      :tools="tools"
      :opening="opening"
      :failed="failed"
      @log="launch"
    />
  </Teleport>
  <div v-if="!shell && (tools || standalone)" class="deck-tools" :class="{ standalone }">
    <BrandMark v-if="standalone" />
    <button v-if="tools" class="log-link" type="button" :aria-busy="opening" @click="launch">
      <UiIcon name="log" :size="19" /> Captain’s Log
    </button>
    <span v-if="failed" class="error" role="alert">Open the log from the toolbar.</span>
  </div>
  <ItemsDeck v-if="items" :controller="items" :tools="tools" :opening="opening" @log="launch" />
  <FleetPanels
    v-if="FleetPanels && (panels.brand || inventory)"
    :panels="panels"
    :inventory="inventory"
    :tools="tools"
    :opening="opening"
    :failed="failed"
    @log="launch"
  />
</template>
