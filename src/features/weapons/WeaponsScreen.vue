<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import OverviewView from './OverviewView.vue'
import TargetingView from './TargetingView.vue'
import type { WeaponsModel } from './model'

defineProps<{ model: WeaponsModel }>()
</script>

<template>
  <div class="arms">
    <p v-if="model.notice" class="answer" :class="{ warning: model.notice.warning }">
      <UiIcon :name="model.notice.warning ? 'warning' : 'check'" :size="16" />{{
        model.notice.text
      }}
    </p>
    <template v-if="model.page === 'overview' || model.targets.length">
      <p v-for="remark in model.remarks" :key="remark" class="answer">{{ remark }}</p>
    </template>
    <TargetingView v-if="model.page === 'targeting'" :model="model" />
    <OverviewView v-else :model="model" />
  </div>
</template>
