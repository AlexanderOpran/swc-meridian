<script setup lang="ts">
import { figure, type Kind } from './model'

defineProps<{
  kinds: readonly Kind[]
  /** The number of listings of each kind that match the search. */
  left: ReadonlyMap<string, number>
  total: number
  chosen: string
}>()
const emit = defineEmits<{ choose: [kind: string] }>()
</script>

<template>
  <div class="kinds" role="group" aria-label="Kind">
    <button class="kind" type="button" :aria-pressed="!chosen" @click="emit('choose', '')">
      <span>All kinds</span>
      <span class="kind-count"
        ><span class="spoken">, </span>{{ figure(total) }}<span class="spoken"> listed</span></span
      >
    </button>
    <button
      v-for="{ name } in kinds"
      :key="name"
      class="kind"
      :class="{ none: !left.has(name) }"
      type="button"
      :aria-pressed="chosen === name"
      @click="emit('choose', chosen === name ? '' : name)"
    >
      <span>{{ name }}</span>
      <span v-if="left.has(name)" class="kind-count"
        ><span class="spoken">, </span>{{ figure(left.get(name) ?? 0)
        }}<span class="spoken"> listed</span></span
      >
    </button>
  </div>
</template>
