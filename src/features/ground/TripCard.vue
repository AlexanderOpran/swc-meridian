<script setup lang="ts">
import { computed } from 'vue'
import { rangeOf, type Spot, type Trip } from './model'

const props = defineProps<{ trip: Trip; here: Spot | null }>()
const range = computed(() =>
  props.here && props.trip.to ? rangeOf(props.here, props.trip.to) : undefined,
)
</script>

<template>
  <section class="walk-card trip-card" aria-label="Walk under way">
    <header>
      <h2>{{ trip.text }}</h2>
      <p v-if="range !== undefined">Range {{ range }}</p>
    </header>
    <p v-if="trip.time" class="trip-time">
      {{ trip.joint }} <b class="trip-clock">{{ trip.time }}</b>
    </p>
    <div class="trip-end">
      <p class="trip-note">
        <span v-for="note in trip.notes" :key="note">{{ note }}</span>
      </p>
      <button class="key" type="button" :disabled="!trip.enabled" @click="trip.press()">
        {{ trip.label }}
      </button>
    </div>
  </section>
</template>
