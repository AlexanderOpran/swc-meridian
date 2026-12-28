<script setup lang="ts">
import type { IconName } from '../../../ui/icons'
import LedgerMark from './LedgerMark.vue'
import type { MarkName } from './marks'
import type { Step } from './model'

withDefaults(
  defineProps<{
    step: Step
    about?: string
    /** In a row, Tab reaches only the steps of the current row. The arrow keys reach all of them. */
    current?: boolean
    /** The main step of a card or a reading. */
    lead?: boolean
    /** Shows only the icon. The label moves to the tooltip. */
    sign?: boolean
  }>(),
  { about: '', current: true, lead: false, sign: false },
)
const drawn: Readonly<Record<string, MarkName | IconName>> = {
  course: 'course',
  stats: 'manifest',
  garrison: 'squad',
}
</script>

<template>
  <a
    v-if="step.href"
    class="step"
    :class="[lead ? 'primary' : 'key', { sign }]"
    :title="sign ? step.label : undefined"
    :href="step.href"
    :data-step="step.id"
    :data-stop="about ? 'step' : undefined"
    :tabindex="current ? undefined : -1"
  >
    <LedgerMark :name="drawn[step.id] ?? 'external'" :size="17" />
    <span :class="sign ? 'spoken' : 'step-label'">{{ step.label }}</span>
    <span v-if="about" class="spoken">{{ ' ' + about }}</span>
  </a>
  <button
    v-else
    class="step"
    :class="[step.enabled && (lead ? 'primary' : 'key'), { sign }]"
    :title="sign ? step.label : undefined"
    type="button"
    :disabled="!step.enabled"
    :data-step="step.id"
    :data-stop="about ? 'step' : undefined"
    :tabindex="current ? undefined : -1"
    @click="step.press()"
  >
    <LedgerMark :name="drawn[step.id] ?? 'external'" :size="17" />
    <span :class="sign ? 'spoken' : 'step-label'"
      >{{ step.label
      }}<template v-if="step.reason && !step.enabled"
        ><span class="spoken">,</span><small>{{ step.reason }}</small></template
      ></span
    >
    <span v-if="about" class="spoken">{{ ' ' + about }}</span>
  </button>
</template>
