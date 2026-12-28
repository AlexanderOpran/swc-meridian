<script setup lang="ts">
import { inject } from 'vue'
import { originalKey } from './original'

/** “the original page” in a sentence. A press leads there, like the key at the top. */
const show = inject(originalKey, () => Promise.resolve())
const press = () => show().catch(reportError)
</script>

<template>
  <button class="in-line" type="button" @click="press"><slot>the original page</slot></button>
</template>
