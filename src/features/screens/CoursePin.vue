<script setup lang="ts">
withDefaults(defineProps<{ size?: number; set?: boolean }>(), { size: 22, set: false })
</script>

<template>
  <!-- One destination out of several. Open it is a sight, chosen it closes on the place. -->
  <svg
    class="pin"
    :class="{ set }"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    focusable="false"
    aria-hidden="true"
  >
    <path class="pin-well" />
    <path class="pin-shade" />
    <path class="pin-ring" pathLength="100" />
    <path class="pin-ticks" d="M12 .7v3.4M23.3 12h-3.4M12 23.3v-3.4M.7 12h3.4" />
    <path class="pin-core" d="M12 8.6 15.4 12 12 15.4 8.6 12z" />
  </svg>
</template>
