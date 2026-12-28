<script setup lang="ts">
import { computed } from 'vue'
import { listed } from '../screens/words'
import IdentityRecord from './IdentityRecord.vue'
import SkillSheet from './SkillSheet.vue'
import WrittenProfile from './WrittenProfile.vue'
import type { CharacterModel } from './model'

const props = defineProps<{ model: CharacterModel }>()
const elsewhere = computed(() => {
  const names = props.model.elsewhere
  return names.length
    ? `${listed(names)} ${names.length > 1 ? 'are' : 'is'} on the original page.`
    : ''
})
</script>

<template>
  <div class="character">
    <IdentityRecord :model="model" />
    <SkillSheet :groups="model.groups" />
    <WrittenProfile v-if="model.texts.length" :texts="model.texts" :edit="model.editProfile" />
    <p v-if="elsewhere" class="elsewhere">{{ elsewhere }}</p>
  </div>
</template>
