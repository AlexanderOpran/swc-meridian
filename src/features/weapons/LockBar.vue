<script setup lang="ts">
import { computed } from 'vue'
import type { Control } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { listed } from '../screens/words'
import { amount, isFriend, type Target } from './model'

const props = defineProps<{
  locked: readonly Target[]
  /** Keys of chosen targets that the search hides. The page still attacks them. */
  away: ReadonlySet<number>
  status: string
  attack: Control | null
  clear: Control | null
}>()
const emit = defineEmits<{
  show: [target: Target]
  release: [target: Target]
  clear: []
  fire: []
}>()

const friends = computed(() => props.locked.filter(isFriend).map(({ name }) => name))
const label = computed(() => props.attack?.label || 'Attack Selected')
</script>

<template>
  <section class="lock-bar" aria-label="Selected targets">
    <p class="tally" role="status">
      <b class="tally-value">{{ locked.length }}</b>
      {{ locked.length === 1 ? 'target' : 'targets' }}
    </p>
    <ul class="tokens">
      <li v-for="target in locked" :key="target.key" :class="{ out: away.has(target.key) }">
        <button
          class="token"
          type="button"
          :title="away.has(target.key) ? 'Out of view, still a target' : 'Show this target'"
          @click="emit('show', target)"
        >
          <ArtCanvas v-if="target.squad[0]?.paint" :paint="target.squad[0].paint" />
          <span class="token-name">{{ target.name }}</span>
          <small v-if="target.spot"
            ><span class="spoken">, </span>Range {{ amount(target.spot.range) }}</small
          >
        </button>
        <button
          class="release"
          type="button"
          :aria-label="'Release ' + target.name"
          :title="'Release ' + target.name"
          @click="emit('release', target)"
        >
          <UiIcon name="close" :size="13" />
        </button>
      </li>
    </ul>
    <button class="quiet clear" type="button" :disabled="!clear?.enabled" @click="emit('clear')">
      {{ clear?.label || 'Clear' }}
    </button>
    <div class="briefing">
      <p v-if="friends.length" class="warning">
        <UiIcon name="warning" :size="15" />{{ listed(friends) }}
        {{ friends.length > 1 ? 'are friends' : 'is a friend' }}
      </p>
      <p v-if="status">{{ status }}</p>
      <p v-else-if="!attack">The original page offers no attack on these.</p>
    </div>
    <button
      class="fire"
      :class="friends.length ? 'key alarm' : 'primary'"
      type="button"
      :disabled="!attack?.enabled"
      @click="emit('fire')"
    >
      {{ label }}<UiIcon name="right" :size="16" />
    </button>
  </section>
</template>
