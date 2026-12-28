<script setup lang="ts">
import EventLog from './EventLog.vue'
import MailBox from './MailBox.vue'
import type { MessagesModel } from './model'

defineProps<{ model: MessagesModel }>()
</script>

<template>
  <MailBox v-if="model.kind === 'letters'" :model="model" />
  <EventLog v-else :model="model" />
</template>
