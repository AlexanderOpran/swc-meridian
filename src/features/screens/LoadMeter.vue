<script setup lang="ts">
import { computed } from 'vue'
import { amount, clean, overBy, share, type Load, type Unit } from './load'

const props = withDefaults(
  defineProps<{ label: string; load: Load; unit: Unit; change?: number }>(),
  { change: 0 },
)
const next = computed(() => clean(props.load.now + props.change))
const over = computed(() => overBy(props.load, props.change))
const show = (value: number) => amount(value, props.unit)
const words = computed(() => {
  const now = `${show(props.load.now)} of ${show(props.load.max)} ${props.unit}`
  if (!props.change) return now
  return over.value
    ? `${now}, ${show(over.value)} ${props.unit} too much with this change`
    : `${now}, ${show(next.value)} after this change`
})
</script>

<template>
  <div class="load" :class="{ over: over > 0 }">
    <span class="load-label">{{ label }}</span>
    <span class="load-words" aria-hidden="true"
      ><b>{{ show(load.now) }}</b
      ><template v-if="change"
        ><span class="load-turn"></span><b class="load-next">{{ show(next) }}</b></template
      >
      of {{ show(load.max) }} {{ unit }}</span
    >
    <span
      class="load-bar"
      role="meter"
      :aria-label="label"
      aria-valuemin="0"
      :aria-valuemax="load.max"
      :aria-valuenow="Math.min(load.now, load.max)"
      :aria-valuetext="words"
    >
      <span
        class="load-fill"
        :style="{ inlineSize: share(Math.min(load.now, next), load.max) + '%' }"
      ></span>
      <span
        v-if="change"
        class="load-ghost"
        :class="{ less: change < 0 }"
        :style="{
          insetInlineStart: share(Math.min(load.now, next), load.max) + '%',
          inlineSize:
            share(Math.max(load.now, next), load.max) -
            share(Math.min(load.now, next), load.max) +
            '%',
        }"
      ></span>
    </span>
  </div>
</template>
