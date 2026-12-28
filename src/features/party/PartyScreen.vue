<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useScreenKeys } from '../screens/keys'
import UiIcon from '../../ui/UiIcon.vue'
import MemberPlate from './MemberPlate.vue'
import NearList from './NearList.vue'
import OrderBar from './OrderBar.vue'
import SeatChair from './SeatChair.vue'
import TacticMark from './TacticMark.vue'
import {
  amount,
  bench,
  everyone,
  shortBy,
  type Act,
  type Member,
  type Order,
  type PartyModel,
} from './model'

const props = defineProps<{ model: PartyModel }>()
const screen = useTemplateRef<HTMLElement>('screen')
const query = ref('')
const chosen = ref<string | null>(null)

// The page's checkboxes and its select don't report changes, so they are read after every press.
const checks = shallowRef<ReadonlySet<number>>(new Set())
const current = ref('')
function look() {
  const on = everyone(props.model).filter((member) => member.check?.isOn())
  checks.value = new Set(on.map((member) => member.key))
  current.value = props.model.orders?.current() ?? ''
}
watch(() => props.model, look, { immediate: true })
function press(run: () => void) {
  run()
  look()
}

const checked = computed(() =>
  everyone(props.model).filter((member) => checks.value.has(member.key)),
)
/** The page preselects “Kick from Party”, so an order only counts once the player has chosen it. */
const order = computed(
  () =>
    props.model.orders?.list.find(
      ({ value }) => value === chosen.value && value === current.value,
    ) ?? null,
)
function choose({ value }: Order) {
  chosen.value = value
  press(() => props.model.orders?.choose(value))
}

/** While the pointer is on someone who could join, the seats they would take light up. */
const aim = ref<number | null>(null)
const guest = computed(() => {
  const member = everyone(props.model).find(({ key }) => key === aim.value)
  const joins = member?.acts.some((act) => act.role === 'join')
  return member && joins && !shortBy(props.model.free, member) ? (member.slots ?? 0) : 0
})
const seats = computed(() => bench(props.model.free, guest.value))

const spot = (key: number) =>
  screen.value?.querySelector<HTMLElement>(`.plate[data-member="${key}"]`) ?? null
function show({ key }: Member) {
  query.value = ''
  nextTick(() => {
    const plate = spot(key)
    plate?.scrollIntoView({ block: 'center' })
    plate?.querySelector<HTMLElement>('.check-key')?.focus({ preventScroll: true })
  }).catch(reportError)
}

// Joining or leaving removes the pressed key. The focus then moves to whoever takes that place.
let left: { key: number; list: string; index: number } | null = null
/** Whoever just left stays in the document, hidden, until the transition ends. */
const plates = (list: string) =>
  Array.from(screen.value?.querySelectorAll<HTMLElement>(list) ?? []).filter(
    (plate) => !plate.matches('.seat-leave-active'),
  )
function act(member: Member, { control }: Act) {
  const plate = spot(member.key)
  const list = plate?.matches('.card') ? '.card' : '.row'
  left = { key: member.key, list, index: plate ? plates(list).indexOf(plate) : 0 }
  if (control) press(control.press)
}
watch(
  () => props.model,
  () => {
    const last = left
    left = null
    if (!last) return
    nextTick(() => {
      const root = screen.value?.getRootNode()
      const active = root instanceof ShadowRoot ? root.activeElement : null
      if (active?.isConnected && !active.closest('.seat-leave-active')) return
      const all = plates(last.list)
      const next = all[Math.min(last.index, all.length - 1)] ?? spot(last.key)
      const hold = ['.act:enabled', 'a'].map((name) => next?.querySelector<HTMLElement>(name))
      hold.find(Boolean)?.focus()
    }).catch(reportError)
  },
)
// The page has answered, so the order is done.
watch(
  () => props.model.notice?.text,
  () => {
    chosen.value = null
  },
)

useScreenKeys((event) => {
  if (event.key !== 'Escape' || !query.value) return
  query.value = ''
  event.preventDefault()
})
/** With nobody to select, the orders would only be in the way. */
const anyone = computed(
  () =>
    props.model.members.length > 0 ||
    props.model.near.some(({ members, unread }) => members.length > 0 || unread),
)
</script>

<template>
  <div ref="screen" class="party">
    <section class="formation" aria-labelledby="formation-name">
      <header class="formation-head">
        <h2 id="formation-name">{{ model.name }}</h2>
        <p class="figure" :class="{ none: !model.count }">
          <b :key="model.count" class="figure-value roll">{{ amount(model.count) }}</b> with you
        </p>
        <p class="figure free" :class="{ none: !model.free }">
          <b :key="model.free" class="figure-value roll">{{ amount(model.free) }}</b>
          {{ model.free === 1 ? 'slot' : 'slots' }} free
        </p>
        <div class="formation-tools">
          <button
            v-if="model.all && model.members.length"
            class="quiet"
            type="button"
            :title="model.all.label || undefined"
            :disabled="!model.all.enabled"
            @click="press(model.all.press)"
          >
            Select all
          </button>
          <span v-if="model.tactic" class="tactic">
            <span id="tactic-name">Tactics</span>
            <button
              class="key"
              type="button"
              aria-describedby="tactic-name"
              :title="model.tactic.note || undefined"
              :disabled="!model.tactic.control.enabled"
              @click="press(model.tactic.control.press)"
            >
              <TacticMark :id="model.tactic.id" />{{ model.tactic.control.label }}
            </button>
          </span>
        </div>
      </header>
      <TransitionGroup
        tag="ul"
        name="seat"
        class="seats"
        :class="{ many: model.members.length > 3 }"
      >
        <MemberPlate
          v-for="member in model.members"
          :key="member.key"
          seated
          :member="member"
          :checked="checks.has(member.key)"
          @press="press"
          @act="act(member, $event)"
        />
        <li v-if="seats.length" key="bench" class="bench" aria-hidden="true">
          <span v-for="(seat, index) in seats" :key="index" class="well empty">
            <span class="cabin"><SeatChair :seat="seat" /></span>
          </span>
        </li>
      </TransitionGroup>
    </section>
    <NearList
      v-model:query="query"
      :model="model"
      :checked="checks"
      @press="press"
      @act="act"
      @aim="aim = $event?.key ?? null"
    />
    <OrderBar
      v-if="model.orders && anyone"
      :orders="model.orders"
      :order="order"
      :checked="checked"
      :party="model.members"
      :notice="model.notice"
      @choose="choose"
      @send="press(model.orders.send.press)"
      @release="press(() => $event.check?.press())"
      @show="show"
    />
    <p v-else-if="model.notice" class="answer alone" :class="{ warning: model.notice.warning }">
      <UiIcon :name="model.notice.warning ? 'warning' : 'check'" :size="16" />{{
        model.notice.text
      }}
    </p>
  </div>
</template>
