<script setup lang="ts">
import { computed } from 'vue'
import type { PageLink } from '../../adapters/page-nav'
import UiIcon from '../../ui/UiIcon.vue'
import { fightLines, type GroundMap, type Report } from './model'

const props = defineProps<{
  map: GroundMap
  reports: readonly Report[]
  calls: readonly PageLink[]
}>()
const lines = computed(() => fightLines(props.map))
/** Weapons Targeting is the urgent link during a fight. */
const urgent = ({ label }: PageLink) => /targeting/iu.test(label)
</script>

<template>
  <section class="fight-card" :class="{ live: lines.length }" aria-label="Fight">
    <header v-if="lines.length">
      <svg class="fight-sign" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
        <path d="M4 4l13 13M20 4L7 17M15 19l4-4M5 15l4 4M18 18l2.5 2.5M6 18l-2.5 2.5" />
      </svg>
      <div>
        <h2>Shots fired</h2>
        <p v-for="line in lines" :key="line">{{ line }}</p>
      </div>
      <nav v-if="calls.length" aria-label="Fight pages">
        <a
          v-for="call in calls"
          :key="call.href"
          class="key"
          :class="{ alarm: urgent(call) }"
          :href="call.href"
          :title="call.note"
          >{{ call.label }}<UiIcon v-if="urgent(call)" name="right" :size="16"
        /></a>
      </nav>
    </header>
    <ul v-if="reports.length" class="reports">
      <li v-for="report in reports" :key="report.key">
        <a class="report" :href="report.href">
          <span class="report-name">{{ report.title }}<small>{{ report.when }}</small></span>
          <span class="report-place">{{ report.place }}</span>
          <UiIcon name="right" :size="16" />
        </a>
      </li>
    </ul>
  </section>
</template>
