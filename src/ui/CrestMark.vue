<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 34 })
</script>

<template>
  <!-- The same drawing as mark.svg, colored by the current theme. -->
  <svg
    class="crest"
    :width="size"
    :height="size"
    viewBox="0 0 40 40"
    fill="none"
    focusable="false"
    aria-hidden="true"
  >
    <path
      class="crest-ring"
      d="M22.4 5.2A15 15 0 0 0 5.2 22.4m12.4 12.4a15 15 0 0 0 17.2-17.2M28 7.3l1 .7M12 32.7l-1-.7M1.8 20h6.4m23.6 0h6.4M20 1.8v6.4m0 23.6v6.4"
    />
    <path class="crest-needle" d="M34.8 5.2 24 24 5.2 34.8 16 16z" />
    <path class="crest-facet" d="M34.8 5.2 20 20 5.2 34.8 24 24z" />
    <path class="crest-tip" d="M34.8 5.2 24 24l-4-4z" />
    <circle class="crest-pin" cx="20" cy="20" r="2.5" />
  </svg>
</template>
