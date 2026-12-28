<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import LedgerMark from './ledger/LedgerMark.vue'
import { opening, type Ship } from './model'

defineProps<{ ship: Ship }>()
</script>

<template>
  <div class="people">
    <dl>
      <div v-for="{ role, mark, name } in ship.posts" :key="role">
        <dt class="fact-name"><LedgerMark :name="mark" :size="16" />{{ role }}</dt>
        <dd :class="{ vacant: !name }">
          {{ name || (name === null ? 'Not stated' : 'None') }}
        </dd>
      </div>
      <div v-for="line in ship.lines" :key="line.label + line.value">
        <dt v-if="line.label" class="fact-name">{{ line.label }}</dt>
        <dd>{{ line.value }}</dd>
      </div>
    </dl>
    <ul v-if="ship.marks.length || ship.notes.length" class="says">
      <li v-for="note in ship.notes" :key="note.text" :class="{ warning: note.warning }">
        <UiIcon v-if="note.warning" name="warning" :size="15" />{{ note.text }}
      </li>
      <li v-for="mark in ship.marks" :key="mark">
        <LedgerMark v-if="opening(mark)" name="board" :size="16" />
        <UiIcon v-else-if="mark === 'Protected'" name="private" :size="15" />{{ mark }}
      </li>
    </ul>
  </div>
</template>
