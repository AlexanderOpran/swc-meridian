<script setup lang="ts">
import { computed } from 'vue'
import { brand } from '../../brand'
import { activityName, siblings, type Destination } from './directory'
import MenuKey from './MenuKey.vue'
import StationMark from './StationMark.vue'

const props = defineProps<{
  links: readonly Destination[]
  activity: Destination | undefined
  /** The name of a page that none of the links leads to. */
  page: string
}>()
const related = computed(() => (props.activity ? siblings(props.links, props.activity) : []))
const name = computed(() => (props.activity ? activityName(props.activity) : props.page))
</script>

<template>
  <MenuKey
    v-if="activity && related.length > 1"
    id="activities"
    name="Game activities"
    :label="name"
    :mark="activity.label"
    :links="related"
  />
  <!-- A menu with one entry would lead nowhere, so the name stands alone. -->
  <span v-else class="activity-name">
    <StationMark v-if="name" :label="activity?.label ?? 'Page'" :size="22" />
    <span>{{ name || brand.name }}</span>
  </span>
</template>
