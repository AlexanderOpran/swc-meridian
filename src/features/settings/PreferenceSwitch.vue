<script setup lang="ts">
import { useId } from 'vue'

const description = useId()
defineProps<{
  label: string
  hint: string
  checked: boolean
  disabled: boolean
}>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="toggle"
    role="switch"
    :aria-label="label"
    :aria-describedby="description"
    :aria-checked="checked"
    :disabled="disabled"
    @click="$emit('toggle')"
  >
    <span>
      <span class="switch-label">{{ label }}</span>
      <span :id="description" class="switch-hint">{{ hint }}</span>
    </span>
    <span class="switch-track" aria-hidden="true"></span>
  </button>
</template>

<style scoped>
.toggle {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 13px 0;
  color: var(--m-text);
  text-align: left;
}

.toggle:not(:disabled):active {
  box-shadow: none;
}

.switch-label,
.switch-hint {
  display: block;
}

.switch-label {
  font-size: 16px;
  font-weight: 560;
}

.toggle:enabled:hover .switch-label {
  color: var(--m-accent);
}

.switch-hint {
  margin-top: 2px;
  color: var(--m-soft);
  font-size: 14px;
  font-weight: 430;
  line-height: 1.4;
}

/* A key in a sunk slot. The slot fills with light when it is on. */
.switch-track {
  flex: none;
  width: 48px;
  padding: 3px;
  border-radius: var(--m-key-round);
  background: var(--m-sunk);
  box-shadow: var(--m-sunk-rim);
}

.switch-track::after {
  content: '';
  display: block;
  width: 21px;
  height: 20px;
  border-radius: var(--m-lens-round);
  background: var(--m-key-lit);
  box-shadow: var(--m-key-rim-lit);
  transition: transform var(--m-ease);
}

[aria-checked='true'] .switch-track {
  background: var(--m-key-on-lit);
  box-shadow: var(--m-key-on-rim);
}

[aria-checked='true'] .switch-track::after {
  background: var(--m-prime);
  box-shadow: var(--m-prime-rim);
  transform: translateX(21px);
}

@media (prefers-reduced-motion: reduce) {
  .switch-track::after {
    transition: none;
  }
}
</style>
