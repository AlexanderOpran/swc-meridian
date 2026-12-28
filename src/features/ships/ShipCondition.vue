<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import LedgerGauge from './ledger/LedgerGauge.vue'
import type { Gauge } from './ledger/model'

defineProps<{ gauges: readonly Gauge[] }>()
</script>

<template>
  <div class="condition">
    <div v-for="gauge in gauges" :key="gauge.name" :class="{ alarm: gauge.alarm }">
      <span class="fact-name"
        ><UiIcon v-if="gauge.alarm" name="warning" :size="15" />{{
          gauge.alarm || gauge.name
        }}</span
      >
      <LedgerGauge :gauge="gauge" told />
    </div>
    <p v-if="!gauges.length" class="unsaid">Condition not stated</p>
  </div>
</template>
