<script setup lang="ts">
import { computed } from 'vue'
import MenuKey from './MenuKey.vue'
import { activityName, directory, sectionOf, type Destination } from './directory'

const props = defineProps<{ links: Destination[]; activity: Destination }>()
const siblings = computed(
  () =>
    directory(props.links, '').find(({ group }) => group === sectionOf(props.activity))?.matches ??
    [],
)
</script>

<template>
  <MenuKey
    id="activities"
    name="Game activities"
    :label="activityName(activity)"
    :mark="activity.label"
    :links="siblings"
  />
</template>
