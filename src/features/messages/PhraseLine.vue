<script setup lang="ts">
import { computed } from 'vue'
import { phraseIn, wordsIn, type Occurrence } from './model'

const props = defineProps<{ event: Occurrence }>()
const parts = computed(() => phraseIn(props.event.phrase))
/** The whole sentence as the game writes it. */
const sentence = computed(() => `${props.event.phrase} ${wordsIn(props.event.words)}`)
</script>

<template>
  <span class="event-phrase" :title="sentence"
    >{{ parts[0] }}<b>{{ parts[1] }}</b>{{ parts[2]
    }}<span class="spoken">{{ parts[3] }}</span></span
  >
</template>
