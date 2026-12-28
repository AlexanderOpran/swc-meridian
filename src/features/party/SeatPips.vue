<script setup lang="ts">
// The slots someone takes, as small seats in a line of text. For half a slot only the cushion fills.
defineProps<{ slots: number }>()
const seat = 'M1.6 1.4h3l1.5 7.4h5.3v3.4H3.8z'
const cushion = 'M3.1 8.8h8.3v3.4H3.8z'
</script>

<template>
  <span class="pips" aria-hidden="true"
    ><svg
      v-for="number in Math.ceil(slots)"
      :key="number"
      viewBox="0 0 13 16"
      width="13"
      height="16"
    >
      <path class="pip-fill" :d="slots < number ? cushion : seat" />
      <path class="pip-frame" :d="seat + 'M4.4 14.8h6.2'" /></svg
  ></span>
</template>
