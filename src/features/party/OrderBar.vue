<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { Notice } from '../../adapters/controls'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { useScreenKeys } from '../screens/keys'
import { listed } from '../screens/words'
import { arrange, isGrave, reach, type Member, type Order, type Orders } from './model'

const props = defineProps<{
  orders: Orders
  /** The order selected on the page, but only once the player has chosen it here. */
  order: Order | null
  checked: readonly Member[]
  party: readonly Member[]
  notice: Notice | null
}>()
const emit = defineEmits<{
  choose: [order: Order]
  send: []
  release: [member: Member]
  show: [member: Member]
}>()

const groups = computed(() => arrange(props.orders.list))
const range = computed(() => (props.order ? reach(props.order, props.checked, props.party) : null))
const names = (members: readonly Member[]) =>
  members.length > 3
    ? `${members[0]?.name}, ${members[1]?.name} and ${members.length - 2} more`
    : listed(members.map(({ name }) => name))
const who = computed(() => {
  const now = range.value
  if (!now) return ''
  if (now.whole) return `Your whole party: ${names(now.reached) || 'nobody yet'}`
  return now.reached.length ? 'For ' + names(now.reached) : ''
})
/** Without anyone to follow it, an order can't be sent. The game checks everything else. */
const ready = computed(
  () =>
    !!props.order && props.orders.send.enabled && (range.value?.whole || !!props.checked.length),
)
const tone = computed(() => {
  if (props.order && isGrave(props.order)) return 'key danger'
  return range.value?.reached.length ? 'primary' : 'key'
})
const busy = computed(() => !!props.checked.length || !!props.order)

/** Only in a small window, where the orders fold behind one key. */
const open = ref(false)
const opener = useTemplateRef<HTMLElement>('opener')
function choose(order: Order) {
  emit('choose', order)
  if (open.value) shut()
}
function shut() {
  open.value = false
  opener.value?.focus()
}
useScreenKeys((event) => {
  if (event.key !== 'Escape' || !open.value) return
  event.preventDefault()
  shut()
})
</script>

<template>
  <section class="console" :class="{ idle: !checked.length }" aria-label="Orders">
    <p v-if="notice" class="answer" :class="{ warning: notice.warning }">
      <UiIcon :name="notice.warning ? 'warning' : 'check'" :size="16" />{{ notice.text }}
    </p>
    <div v-if="busy" class="briefing">
      <p class="tally" role="status"><b class="tally-value">{{ checked.length }}</b> checked</p>
      <ul v-if="checked.length" class="tokens">
        <li
          v-for="member in checked"
          :key="member.key"
          :class="{ out: range?.left.includes(member) }"
        >
          <button class="token" type="button" @click="emit('show', member)">
            <ArtCanvas :paint="member.paint" /><span>{{ member.name }}</span>
          </button>
          <button
            class="release"
            type="button"
            :aria-label="'Uncheck ' + member.name"
            :title="'Uncheck ' + member.name"
            @click="emit('release', member)"
          >
            <UiIcon name="close" :size="13" />
          </button>
        </li>
      </ul>
      <div class="effect">
        <p v-if="!order">Choose what they should do</p>
        <template v-else>
          <p>
            <strong v-if="who">{{ who }}</strong
            ><span v-else-if="!checked.length">Check who should follow this order</span
            ><span v-if="range?.left.length" class="warning"
              ><UiIcon name="warning" :size="14" />{{
                names(range.left) + (range.left.length > 1 ? ' are ' : ' is ') + range.why
              }}</span
            >
          </p>
          <p v-if="order.effect" class="effect-words">{{ order.effect }}</p>
        </template>
      </div>
      <button class="send" :class="tone" type="button" :disabled="!ready" @click="emit('send')">
        {{ order?.label || orders.send.label }}<UiIcon v-if="order" name="right" :size="15" />
      </button>
    </div>
    <button
      ref="opener"
      class="key unfold"
      type="button"
      :aria-expanded="open"
      @click="open = !open"
    >
      Orders<UiIcon name="down" :size="15" />
    </button>
    <div class="orders" :class="{ open }">
      <span class="orders-name">With selected</span>
      <div
        v-for="group in groups"
        :key="group.name"
        class="order-group"
        role="group"
        :aria-label="group.name || 'Leave'"
      >
        <span v-if="group.name" class="order-name">{{ group.name }}</span>
        <button
          v-for="entry in group.orders"
          :key="entry.value"
          class="key"
          :class="{ grave: isGrave(entry) }"
          type="button"
          :title="entry.effect || undefined"
          :disabled="!entry.enabled"
          :aria-pressed="order?.value === entry.value"
          @click="choose(entry)"
        >
          {{ entry.label }}
        </button>
      </div>
    </div>
  </section>
</template>
