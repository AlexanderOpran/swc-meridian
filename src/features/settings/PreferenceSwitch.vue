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
  width: 100%;
  display: flex;
  padding: 18px 0;
  justify-content: space-between;
  align-items: center;
  text-align: left;
  border-radius: 0;
  gap: 16px;
  color: var(--m-text);
}

.toggle:not(:last-child) {
  border-bottom: 1px solid var(--m-rule);
}

.switch-label,
.switch-hint {
  display: block;
}

.switch-label {
  font-size: 16px;
  font-weight: 550;
}

.toggle:enabled:hover .switch-label {
  color: var(--m-accent);
}

.switch-hint {
  margin-top: 5px;
  color: var(--m-dim);
  font-size: 14px;
  font-weight: 400;
  line-height: 1.4;
}

.switch-track {
  flex: none;
  width: 40px;
  padding: 3px;
  border: 1px solid var(--m-control);
  background: var(--m-raised);
  border-radius: 18px;
}

.switch-track::after {
  content: '';
  display: block;
  background: var(--m-soft);
  height: 16px;
  width: 16px;
  border-radius: 50%;
  transition: transform var(--m-ease);
}

[aria-checked='true'] .switch-track {
  background: var(--m-accent);
  border-color: var(--m-accent);
}

[aria-checked='true'] .switch-track::after {
  transform: translateX(16px);
  background: var(--m-accent-ink);
}

@media (prefers-reduced-motion: reduce) {
  .switch-track::after {
    transition: none;
  }
}

@media (forced-colors: active) {
  .switch-track::after {
    /* A filled border stays visible when both backgrounds become ButtonFace. */
    border: 8px solid ButtonText;
  }
}
</style>
