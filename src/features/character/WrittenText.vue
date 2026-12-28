<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue'
import type { Writing } from './model'

defineProps<{ text: Writing }>()
const id = useId()
const body = useTemplateRef<HTMLElement>('body')
const open = ref(false)
/** The text doesn't fit in the closed box, so it needs the button and a faded end. */
const long = ref(false)

let watcher: ResizeObserver | undefined
onMounted(() => {
  watcher = new ResizeObserver(() => {
    const box = body.value
    if (box && !open.value) long.value = box.scrollHeight > box.clientHeight + 2
  })
  if (body.value) watcher.observe(body.value)
})
onBeforeUnmount(() => watcher?.disconnect())
</script>

<template>
  <article class="text" :aria-label="text.title">
    <header>
      <h3>{{ text.title }}</h3>
      <button
        v-if="long"
        class="key"
        type="button"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        {{ open ? 'Show less' : 'Read all' }}
      </button>
    </header>
    <div :id="id" ref="body" class="text-body" :class="{ open, cut: long && !open }">
      <p v-for="(line, index) in text.lines" :key="index">{{ line }}</p>
    </div>
    <p v-if="text.beyond" class="beyond">Its {{ text.beyond }} are on the original page.</p>
  </article>
</template>
