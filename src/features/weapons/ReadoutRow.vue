<script setup lang="ts">
import type { Readout } from './model'

/** The figures of one weapon. Each has the same column and scale in every row. */
defineProps<{ readouts: readonly Readout[] }>()
</script>

<template>
  <dl class="readouts">
    <div
      v-for="readout in readouts"
      :key="readout.label"
      class="readout"
      :class="{ unread: !readout.text }"
      :style="{
        '--from': readout.from / readout.max,
        '--to': readout.to / readout.max,
      }"
    >
      <dt>{{ readout.label }}</dt>
      <dd>
        <template v-if="readout.text">{{ readout.text }}</template
        ><template v-else
          ><span aria-hidden="true">–</span><span class="spoken">not stated</span></template
        >
      </dd>
      <i class="readout-bar" aria-hidden="true"></i>
    </div>
  </dl>
</template>
