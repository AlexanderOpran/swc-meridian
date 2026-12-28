<script setup lang="ts">
import { computed } from 'vue'
import LedgerStep from './ledger/LedgerStep.vue'
import { leadStep, sortedSteps, type Ship } from './model'
import ShipCondition from './ShipCondition.vue'
import ShipFigure from './ShipFigure.vue'
import ShipPeople from './ShipPeople.vue'
import ShipPlace from './ShipPlace.vue'

// A few ships don't need a list. Each gets a card that answers everything at once: what it is, how
// it is, where it is, who has it, what can be done.
const props = defineProps<{ ship: Ship; face: number; alone: boolean; checked: boolean }>()
const emit = defineEmits<{ check: [] }>()
const steps = computed(() => sortedSteps(props.ship.steps))
const lead = computed(() => leadStep(props.ship.steps))

/** The original box decides. This one only repeats what it says. */
function toggle(event: Event) {
  emit('check')
  if (event.target instanceof HTMLInputElement)
    event.target.checked = props.ship.check?.on() ?? false
}
</script>

<template>
  <article
    class="vessel"
    :class="{ alone, checked, alarmed: ship.alarms.length }"
    :data-ship="ship.key"
    :aria-label="ship.name"
  >
    <ShipFigure :ship="ship" />
    <header class="card-lead">
      <h2>{{ ship.name }}</h2>
      <p class="card-kind">{{ ship.kind }}</p>
      <p v-if="ship.info" class="card-info">{{ ship.info }}</p>
    </header>
    <label v-if="ship.check" class="card-check">
      <span>{{ checked ? 'Selected' : 'Select' }}<span class="spoken"> {{ ship.name }}</span></span>
      <input
        class="check-key"
        type="checkbox"
        data-meridian-check=""
        :checked="checked"
        :disabled="!ship.check.enabled"
        @change="toggle"
      />
    </label>
    <ShipCondition :gauges="ship.gauges" />
    <ShipPlace :ship="ship" :face="face" :size="alone ? 52 : 34" />
    <ShipPeople :ship="ship" />
    <footer class="card-foot">
      <LedgerStep v-for="step in steps" :key="step.id" :step="step" :lead="step.id === lead?.id" />
      <p class="card-tag">
        <span v-if="ship.more">More on the original page</span>
        <a v-if="ship.tag" :href="ship.tag.href">ID# {{ ship.tag.text }}</a>
      </p>
    </footer>
  </article>
</template>
