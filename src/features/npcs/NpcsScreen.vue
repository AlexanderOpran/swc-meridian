<script setup lang="ts">
import EmptyView from '../screens/EmptyView.vue'
import type { NpcsModel } from './model'
import NpcCard from './NpcCard.vue'

defineProps<{ model: NpcsModel }>()
</script>

<template>
  <div class="npcs">
    <section v-for="group in model.groups" :key="group.name" class="npc-group">
      <h2>{{ group.name }} <span v-if="group.npcs.length">{{ group.npcs.length }}</span></h2>
      <div v-if="group.npcs.length" class="npc-cards" :class="{ lone: group.npcs.length === 1 }">
        <NpcCard v-for="npc in group.npcs" :key="npc.key" :npc="npc" />
      </div>
      <EmptyView
        v-else
        mark="NPC Control"
        :lines="[
          ...(group.words.length ? group.words : ['Nobody here.']),
          'NPCs in your party show up here with the gear they wear.',
        ]"
      />
    </section>
  </div>
</template>
