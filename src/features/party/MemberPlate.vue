<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import GaugeBar from './GaugeBar.vue'
import SeatChair from './SeatChair.vue'
import SeatPips from './SeatPips.vue'
import {
  amount,
  needsLook,
  seatsOf,
  shortBy,
  signs,
  slotWords,
  squad,
  type Act,
  type Member,
} from './model'

const props = defineProps<{
  member: Member
  checked: boolean
  /** In the party: drawn as a card with a seat. Everyone else is a row. */
  seated?: boolean
  /** Free slots in the party, for those who could join. */
  free?: number
}>()
const emit = defineEmits<{ press: [run: () => void]; act: [act: Act]; aim: [on: boolean] }>()

const seats = computed(() => seatsOf(props.member))
const about = computed(() => [props.member.job, props.member.race].filter(Boolean).join(', '))
const group = computed(() => (props.seated ? squad(props.member) : null))
const pictures = computed(() => (props.seated ? signs(props.member) : props.member.marks))
const facts = computed(() =>
  [
    { label: 'Owner', value: props.member.owner },
    // Friend or not. It is left out for the party, because everyone there is on your side.
    { label: '', value: props.seated ? '' : props.member.side },
    ...props.member.rest.map((value) => ({ label: '', value })),
  ].filter(({ value }) => value),
)
const short = computed(() => (props.free === undefined ? 0 : shortBy(props.free, props.member)))

/** The page's checkbox decides, so this one always shows what that one says. */
function flip(event: Event) {
  const { check } = props.member
  if (!check || !(event.target instanceof HTMLInputElement)) return
  emit('press', check.press)
  event.target.checked = check.isOn()
}
</script>

<template>
  <li
    class="plate"
    :class="[seated ? 'card' : 'row', { checked }]"
    :data-member="member.key"
    :style="{ '--seats': seats.length }"
    @pointerenter="emit('aim', true)"
    @pointerleave="emit('aim', false)"
    @focusin="emit('aim', true)"
    @focusout="emit('aim', false)"
  >
    <span v-if="seated" class="well">
      <span class="cabin">
        <SeatChair
          v-for="(seat, index) in seats"
          :key="index"
          :seat="seat"
          :unknown="member.slots === null"
        />
      </span>
      <span class="portrait"><ArtCanvas :paint="member.paint" /></span>
      <span class="rail">{{ member.slots === null ? '' : slotWords(member.slots) }}</span>
    </span>
    <span v-else class="portrait"><ArtCanvas :paint="member.paint" /></span>
    <div class="who">
      <component :is="seated ? 'h3' : 'h4'" class="name">
        <a v-if="member.href" :href="member.href">{{ member.name }}</a
        ><template v-else>{{ member.name }}</template>
      </component>
      <p v-if="about">{{ about }}</p>
    </div>
    <span class="choice">
      <input
        v-if="member.check"
        class="check-key"
        type="checkbox"
        data-meridian-check=""
        :checked="checked"
        :disabled="!member.check.enabled"
        :aria-label="'Select ' + member.name"
        @change="flip"
      />
    </span>
    <div class="health">
      <GaugeBar v-for="gauge in member.gauges" :key="gauge.label" :gauge="gauge" />
    </div>
    <div class="signs">
      <template v-for="mark in pictures" :key="mark.words + mark.href">
        <a v-if="mark.href" class="sign quiet" :href="mark.href" :title="mark.note || undefined"
          >{{ mark.words }}<UiIcon name="right" :size="14"
        /></a>
        <button
          v-else-if="mark.control"
          class="sign quiet"
          :class="{ warning: needsLook(mark) }"
          type="button"
          :title="mark.note || undefined"
          :disabled="!mark.control.enabled"
          @click="emit('press', mark.control.press)"
        >
          <UiIcon v-if="needsLook(mark)" name="warning" :size="15" />{{ mark.words
          }}<UiIcon class="sign-go" name="right" :size="14" />
        </button>
        <span v-else class="sign" :class="{ warning: needsLook(mark) }"
          ><UiIcon v-if="needsLook(mark)" name="warning" :size="15" />{{ mark.words }}</span
        >
      </template>
    </div>
    <p class="facts">
      <span v-for="fact in facts" :key="fact.label + fact.value"
        ><small v-if="fact.label">{{ fact.label }}<span class="spoken">: </span></small
        >{{ fact.value }}</span
      >
    </p>
    <span v-if="!seated" class="size">
      <template v-if="member.slots !== null">
        <SeatPips :slots="member.slots" /><b class="size-words">{{ slotWords(member.slots) }}</b
        ><small v-if="short" class="warning">{{ amount(short) }} too many</small>
      </template>
    </span>
    <div class="keys">
      <a v-if="group" class="quiet squad" :href="group.href" :title="group.note || group.words"
        >Squad<UiIcon name="right" :size="14"
      /></a>
      <template v-for="act in member.acts" :key="act.label">
        <a v-if="act.href" class="key" :href="act.href" :title="act.note || undefined">{{
          act.label
        }}</a>
        <button
          v-else
          class="act"
          :class="act.role === 'leave' ? 'quiet leave' : 'key'"
          type="button"
          :title="act.note || undefined"
          :disabled="!act.control?.enabled"
          @click="emit('act', act)"
        >
          <svg v-if="act.role === 'leave'" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 4H5v16h6M10 12h10m-4.5-4.5L20 12l-4.5 4.5" /></svg
          >{{ act.label }}<span class="spoken">: {{ member.name }}</span>
        </button>
      </template>
    </div>
  </li>
</template>
