<script setup lang="ts">
import type { IconName } from '../../../ui/icons'
import LedgerMark from './LedgerMark.vue'
import type { MarkName } from './marks'
import type { Step } from './model'

withDefaults(
  defineProps<{
    step: Step
    about?: string
    /** Inside a row the arrow keys lead here, and Tab only from the current row. */
    current?: boolean
    /** The one main step of a reading. */
    lead?: boolean
    /** Only its sign, with the words in a tooltip. */
    sign?: boolean
  }>(),
  { about: '', current: true, lead: false, sign: false },
)
const drawn: Readonly<Record<string, MarkName | IconName>> = {
  course: 'compass',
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
