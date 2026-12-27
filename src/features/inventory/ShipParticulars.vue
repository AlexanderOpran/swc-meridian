<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import type { Ship } from './model'

const props = defineProps<{ ship: Ship; preview?: boolean }>()
const facts = computed(() =>
  [
    { label: 'System', value: props.ship.system },
    { label: 'Position', value: props.ship.position },
    { label: 'Cargo', value: props.ship.cargo },
    { label: 'Hull', value: props.ship.hull },
  ].filter((item) => item.value),
)
</script>

<template>
  <div class="particulars">
    <div :aria-live="preview ? undefined : 'polite'">
      <strong v-if="preview">{{ ship.name }}</strong>
      <h2 v-else>{{ ship.name }}</h2>
      <p v-if="ship.model">{{ ship.model }}</p>
      <span v-if="ship.status" class="ship-status" :class="{ warning: ship.warning }">
        <UiIcon v-if="ship.warning" name="warning" />
        <UiIcon v-else-if="ship.status === 'In transit'" name="transit" />
        <UiIcon v-else-if="ship.status === 'In orbit'" name="orbit" />
        <span v-else-if="ship.status === 'Docked'" class="status-point"></span>
        {{ ship.status }}
      </span>
      <span v-if="!preview" class="ship-status selection">
        <UiIcon v-if="ship.selected" name="check" />
        {{ ship.selected ? 'Selected for actions' : 'Not selected for actions' }}
      </span>
    </div>
    <dl v-if="facts.length">
      <div v-for="item in facts" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>
    <slot />
  </div>
</template>
