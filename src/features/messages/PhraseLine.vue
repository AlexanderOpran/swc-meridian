<script setup lang="ts">
import { computed } from 'vue'
import { phraseIn, wordsIn, type Occurrence } from './model'

const props = defineProps<{ event: Occurrence }>()
const parts = computed(() => {
  const [lead, amount, rest, tail] = phraseIn(props.event.phrase)
  const [, figure = amount, unit = ''] = /^(\S+)(\s.+)$/u.exec(amount) ?? []
  // “You gained” is hidden from the eye. The stylesheet writes a plus before the figure instead.
  return { lead, figure, unit, rest, tail, gain: /^you gained\s*$/iu.test(lead) && !rest }
})
const sentence = computed(() => `${props.event.phrase} ${wordsIn(props.event.words)}`)
</script>

<template>
  <span class="event-phrase" :title="sentence"
    ><span :class="{ spoken: parts.gain }">{{ parts.lead }}</span
    ><b :class="{ gain: parts.gain }">{{ parts.figure }}</b>{{ parts.unit }}{{ parts.rest
    }}<span class="spoken">{{ parts.tail }}</span></span
  >
</template>
