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
  padding: 12px 0;
  border-radius: 0;
  color: var(--m-text);
  text-align: left;
}

/* The row has no key of its own. Focus and press show on the switch. */
.toggle:focus-visible {
  outline: none;
}

.toggle:enabled:active {
  box-shadow: none;
}

/* A switch is also disabled while its change is saved, but too briefly to look it. */
[aria-busy='false'] > .toggle:disabled {
  opacity: 0.5;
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

/* A key in a slot. The slot is lit while the switch is on. */
.switch-track {
  --knob: var(--m-key);
  --knob-lit: var(--m-key-lit);
  --knob-rim: var(--m-key-rim);
  --knob-rim-lit: var(--m-key-rim-lit);

  flex: none;
  width: 50px;
  padding: 3px;
  border-radius: var(--m-key-round);
  background: var(--m-sunk);
  box-shadow: var(--m-sunk-rim);
}

[aria-checked='true'] .switch-track {
  --knob: var(--m-prime);
  --knob-lit: var(--m-prime-lit);
  --knob-rim: var(--m-prime-rim);
  --knob-rim-lit: var(--m-prime-rim);
  --shift: 22px;

  background: var(--m-key-on-lit);
  box-shadow: var(--m-key-on-rim);
}

.toggle:focus-visible .switch-track {
  outline: 2px solid var(--m-accent);
  outline-offset: 2px;
}

.switch-track::after {
  content: '';
  display: block;
  width: 22px;
  height: 22px;
  border-radius: var(--m-lens-round);
  background: var(--knob);
  box-shadow: var(--knob-rim);
  transform: translateX(var(--shift, 0));
  transition: transform var(--m-ease);
}

.toggle:enabled:hover .switch-track::after {
  background: var(--knob-lit);
  box-shadow: var(--knob-rim-lit);
}

.toggle:enabled:active .switch-track::after {
  box-shadow: var(--m-key-down);
}

@media (prefers-reduced-motion: reduce) {
  .switch-track::after {
    transition: none;
  }
}
</style>
