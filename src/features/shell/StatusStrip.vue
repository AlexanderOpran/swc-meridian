<script setup lang="ts">
import { computed } from 'vue'
import type { GameStrip } from '../../adapters/game-strip'
import MenuKey, { type MenuLink } from './MenuKey.vue'
import StationMark from './StationMark.vue'

const props = defineProps<{
  strip: GameStrip
  settings?: string | undefined
  /** A narrow window only shows the lamps that report something new. */
  compact: boolean
}>()

const lamps = computed(() =>
  props.compact ? props.strip.signals.filter((signal) => signal.lit) : props.strip.signals,
)
/** The number in the game's own words, such as “2 New Messages”. Not every note has one. */
const amount = (note: string) => /^\d[\d,]*/u.exec(note)?.[0]
/** News for everybody. The other lamps are about the player. */
const shared = new Set(['Sim News', 'GNS'])
const personal = computed<MenuLink[]>(() => {
  const { online, logout } = props.strip
  return [
    ...(online ? [{ ...online, mark: 'Members' }] : []),
    ...(props.settings ? [{ label: 'Settings', href: props.settings }] : []),
    { label: 'Log out', href: logout, apart: true },
  ]
})
</script>

<template>
  <div v-if="lamps.length || !compact" class="status-strip">
    <nav v-if="lamps.length" class="lamps" aria-label="News and messages">
      <a
        v-for="signal in lamps"
        :key="signal.label"
        :href="signal.href"
        :class="{ lit: signal.lit, shared: shared.has(signal.label) }"
        :data-count="signal.lit ? amount(signal.note) : undefined"
        :title="signal.note"
        :aria-label="signal.lit ? signal.label + ', ' + signal.note : signal.label"
      >
        <StationMark :label="signal.label" :size="20" />
        <span v-if="signal.lit" class="lamp-word">{{ signal.label }}</span>
      </a>
    </nav>
    <time
      v-if="strip.clock && !compact"
      :title="`Year ${strip.clock.year}, Day ${strip.clock.day}, ${strip.clock.time}`"
    >
      <span class="date">Day {{ strip.clock.day }}</span>
      <span class="hour">{{ strip.clock.time }}</span>
    </time>
    <MenuKey
      v-if="!compact"
      id="player"
      class="player"
      name="Account"
      :label="strip.player"
      mark="Character"
      :links="personal"
    />
  </div>
</template>
