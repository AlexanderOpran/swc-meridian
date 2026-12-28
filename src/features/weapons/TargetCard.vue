<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import StanceMark from './StanceMark.vue'
import VitalGauge from './VitalGauge.vue'
import { amount, isFriend, kinds, together, type Target } from './model'

const props = defineProps<{
  target: Target
  locked: boolean
  /** Chosen by the last press. */
  fresh: boolean
  /** The one target on the page. */
  sole: boolean
}>()
const emit = defineEmits<{ press: [run: () => void]; aim: [on: boolean] }>()

const lead = computed(() => props.target.squad[0])
const several = computed(() => props.target.squad.length > 1)
const type = computed(() => kinds(props.target.squad))
/** The bars of the whole group. With one member they are the member's own. */
const health = computed(() =>
  several.value
    ? together(props.target.squad)
    : (lead.value?.gauges ?? []).map((gauge) => ({ ...gauge, count: 1 })),
)
const friend = computed(() => isFriend(props.target))
/** A single target's Attack is the main key, until Attack Selected appears for it. */
const attackKey = computed(() =>
  friend.value ? 'key alarm' : props.sole && !props.locked ? 'primary' : 'key',
)

/**
 * Extra grid rows of 26px that this card spans, estimated from its text. A low estimate still works,
 * but the grid then stretches the neighboring cards too.
 */
const more = computed(() => {
  const { name, flag, squad } = props.target
  const lines = Math.min(3, Math.ceil(name.length / 22)) - 1
  const wraps = (flag?.label.length ?? 0) + type.value.length > 20 ? 1 : 0
  const words = Math.max(0, (health.value.length - 1) * 37 + (lines + wraps) * 20 - 24)
  const members = several.value
    ? squad.reduce((sum, { gauges }) => sum + Math.max(28, gauges.length * 20), 12)
    : 0
  return Math.ceil((words + members) / 26)
})

/** Shows the state of the page's checkbox, which may refuse the press. */
function flip(event: Event) {
  const { check } = props.target
  if (!(event.target instanceof HTMLInputElement)) return
  emit('press', check.press)
  event.target.checked = check.isOn()
}
</script>

<template>
  <li
    class="target"
    :class="[target.flag?.stance ?? 'other', { locked, fresh, several, friend }]"
    :data-target="target.key"
    :style="{ '--more': more }"
    @pointerenter="emit('aim', true)"
    @pointerleave="emit('aim', false)"
    @focusin="emit('aim', true)"
    @focusout="emit('aim', false)"
  >
    <div class="target-panel">
      <div class="target-top">
        <!-- The picture is a label, so pressing it toggles the same checkbox. -->
        <label class="scope" :for="'lock-' + target.key">
          <span class="scope-glass">
            <ArtCanvas v-if="lead?.paint" :paint="lead.paint" /><i class="reticle"></i>
          </span>
          <span class="scope-rail"
            ><template v-if="target.spot"
              >Range <b>{{ amount(target.spot.range) }}</b></template
            ></span
          >
        </label>
        <div class="target-name">
          <h3>
            <a v-if="target.href" :href="target.href">{{ target.name }}</a
            ><template v-else>{{ target.name }}</template>
          </h3>
          <p>
            <span v-if="target.flag" class="flag" :class="target.flag.stance"
              ><StanceMark :stance="target.flag.stance" :size="13" />{{ target.flag.label }}</span
            ><span v-if="type" class="target-type">{{ type }}</span>
          </p>
        </div>
        <span class="choice">
          <input
            :id="'lock-' + target.key"
            class="check-key"
            type="checkbox"
            data-meridian-check=""
            :checked="locked"
            :disabled="!target.check.enabled"
            :aria-label="'Select ' + target.name"
            @change="flip"
          />
        </span>
        <div class="target-health">
          <VitalGauge
            v-for="gauge in health"
            :key="gauge.label"
            :gauge="gauge"
            :whose="target.name"
            :count="gauge.count"
          />
        </div>
        <p class="target-facts">
          <span v-if="target.spot"
            ><small>Position</small> <b>{{ target.spot.x }}, {{ target.spot.y }}</b></span
          >
          <span v-if="target.slots !== null && several"
            ><b>{{ amount(target.slots) }}</b> {{ target.slots === 1 ? 'slot' : 'slots' }}</span
          >
          <span v-for="line in target.lines" :key="line" class="target-line">{{ line }}</span>
        </p>
        <div class="target-keys">
          <template v-for="act in target.acts" :key="act.label">
            <a v-if="act.href" class="key" :href="act.href" :title="act.note || undefined">{{
              act.label
            }}</a>
            <button
              v-else
              class="act"
              :class="attackKey"
              type="button"
              :title="act.note || undefined"
              :disabled="!act.control?.enabled"
              @click="act.control && emit('press', act.control.press)"
            >
              {{ act.label }}<span class="spoken"> {{ target.name }}</span
              ><UiIcon name="right" :size="15" />
            </button>
          </template>
        </div>
      </div>
      <ul v-if="several" class="squad" :aria-label="'Members of ' + target.name">
        <li v-for="soldier in target.squad" :key="soldier.key" class="soldier">
          <span class="face"><ArtCanvas v-if="soldier.paint" :paint="soldier.paint" /></span>
          <span class="soldier-name" :title="soldier.name">{{ soldier.name || soldier.type }}</span>
          <VitalGauge
            v-for="gauge in soldier.gauges"
            :key="gauge.label"
            :gauge="gauge"
            :whose="soldier.name || soldier.type"
          />
        </li>
      </ul>
    </div>
  </li>
</template>
