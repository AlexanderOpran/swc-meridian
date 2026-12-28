<script setup lang="ts">
import { computed } from 'vue'
import type { PageLink } from '../../adapters/page-nav'
import { listed } from '../screens/words'
import WrittenText from './WrittenText.vue'
import { written, type Writing } from './model'

const props = defineProps<{ texts: readonly Writing[]; edit: PageLink | null }>()
const full = computed(() => props.texts.filter(written))
const empty = computed(() => {
  const names = props.texts.filter((text) => !written(text)).map(({ title }) => title)
  return names.length ? `${listed(names)} ${names.length > 1 ? 'are' : 'is'} empty.` : ''
})
</script>

<template>
  <section class="profile" aria-label="Profile">
    <header class="profile-head">
      <h2>Profile</h2>
      <p v-if="empty">{{ empty }}</p>
      <a v-if="edit" class="key" :href="edit.href" :title="edit.note || undefined">{{
        edit.label
      }}</a>
    </header>
    <div v-if="full.length" class="texts">
      <WrittenText v-for="text in full" :key="text.title" :text="text" />
    </div>
  </section>
</template>
