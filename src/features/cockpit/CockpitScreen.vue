<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import { listed } from '../screens/words'
import OriginalWay from '../screens/OriginalWay.vue'
import BridgeView from './BridgeView.vue'
import PlannerView from './PlannerView.vue'
import type { CockpitModel } from './model'

defineProps<{ model: CockpitModel }>()
</script>

<template>
  <div class="cockpit">
    <!-- Hidden from screen readers, because ScreenHost already announces the notice. -->
    <p
      v-if="model.notice"
      class="answer"
      :class="{ warning: model.notice.warning }"
      aria-hidden="true"
    >
      <UiIcon :name="model.notice.warning ? 'warning' : 'check'" :size="16" />{{
        model.notice.text
      }}
    </p>
    <PlannerView v-if="model.planner" :model="model" :planner="model.planner" />
    <BridgeView v-else :model="model" />
    <p v-if="model.elsewhere.length" class="elsewhere">
      Also on <OriginalWay />: {{ listed(model.elsewhere) }}
    </p>
  </div>
</template>
