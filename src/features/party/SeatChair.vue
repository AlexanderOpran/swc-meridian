<script setup lang="ts">
import type { Seat } from './model'

/** One slot, drawn as a seat. Each of the two lamps above it stands for half a slot. */
defineProps<{ seat: Seat; unknown?: boolean }>()
</script>

<template>
  <span
    class="chair"
    :class="{ taken: seat[0] !== 'open', guest: seat.includes('guest') }"
    aria-hidden="true"
  >
    <i class="beam"></i>
    <i class="headrest"></i>
    <i class="back"></i>
    <i class="cushion"></i>
    <template v-if="!unknown">
      <b v-for="(lamp, index) in seat" :key="index" class="lamp" :class="lamp"></b>
    </template>
  </span>
</template>
