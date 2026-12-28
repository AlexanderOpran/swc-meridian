<script setup lang="ts">
import LedgerGauge from './LedgerGauge.vue'
import LedgerMark from './LedgerMark.vue'
import LedgerStep from './LedgerStep.vue'
import type { Cell, Mark } from './model'

defineProps<{
  cell: Cell | null
  about: string
  mark?: Mark | undefined
  rare?: boolean | undefined
  current: boolean
}>()
</script>

<template>
  <span v-if="!cell" :class="rare ? 'spoken' : 'cell-text is-quiet'">Not stated</span>
  <template v-else-if="cell.kind === 'words'">
    <span class="cell-text" :class="cell.tone && `is-${cell.tone}`">{{ cell.text }}</span>
    <span v-if="cell.note" class="cell-note"><span class="spoken">, </span>{{ cell.note }}</span>
  </template>
  <LedgerGauge v-else-if="cell.kind === 'gauge'" :gauge="cell" />
  <template v-else-if="cell.kind === 'condition'">
    <span v-if="!cell.alarms.length" class="cell-text is-quiet">{{ cell.state || 'Sound' }}</span>
    <!-- One line for each fault, so that none is cut. -->
    <span v-for="(alarm, index) in cell.alarms" :key="alarm" class="cell-text is-alarm fault">
      <LedgerMark v-if="!index" name="warning" :size="15" />{{ alarm
      }}<span v-if="!index && cell.alarms.length > 1" class="fault-more" aria-hidden="true"
        >+{{ cell.alarms.length - 1 }}</span
      ></span
    >
    <!-- Three full gauges would only repeat “Sound”. -->
    <span v-if="cell.alarms.length || cell.state" class="trio">
      <LedgerGauge v-for="gauge in cell.gauges" :key="gauge.name" :gauge="gauge" bare />
    </span>
  </template>
  <span v-else-if="cell.kind === 'person'" class="cell-text person" :class="{ vacant: !cell.name }">
    <LedgerMark v-if="mark && cell.name" class="cell-role" :name="mark" :size="14" />
    {{ cell.name || cell.vacant }}</span
  >
  <LedgerStep v-else :step="cell.step" :about="about" :current="current" :sign="!!cell.sign" />
</template>
