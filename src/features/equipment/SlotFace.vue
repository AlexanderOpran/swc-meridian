<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { ghosts } from './ghosts'
import type { Gear, Slot } from './model'
import SlotSign from './SlotSign.vue'

/** What a place shows: the gear in it, or a picture of the kind of gear that belongs there. */
const props = defineProps<{
  place: Slot
  /** The thing in hand, if this place takes it. */
  offered: Gear | null
}>()
const ghost = computed(() => ghosts[props.place.code])
</script>

<template>
  <span class="seat">
    <ArtCanvas v-if="place.gear" :paint="place.gear.paint" />
    <!-- A preview of the thing in hand. -->
    <ArtCanvas v-else-if="offered" class="ghost" :paint="offered.paint" />
    <template v-else>
      <SlotSign v-if="ghost" :ghost="ghost" :code="place.code" />
      <ArtCanvas v-else-if="place.outline" class="outline" :paint="place.outline" />
      <UiIcon v-if="place.locked" class="lock" name="private" :size="13" />
    </template>
  </span>
</template>
