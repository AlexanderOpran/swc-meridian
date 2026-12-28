<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { previewIntent } from '../../integration/floating'
import { words, type Skill } from './model'

const props = defineProps<{
  skill: Skill
  /** The best level on the sheet. The page names no other measure. */
  best: number
  /** The one row that Tab reaches. */
  current: boolean
  shown: boolean
  pinned: boolean
}>()
const emit = defineEmits<{ peek: []; leave: []; pin: []; walk: [event: KeyboardEvent] }>()
const row = useTemplateRef<HTMLElement>('row')
/** More lamps than this can't be counted at a glance, so they join into one line. */
const countable = 12

let release: (() => void) | undefined
onMounted(() => {
  if (row.value && props.skill.text)
    release = previewIntent(
      row.value,
      () => emit('peek'),
      () => emit('leave'),
    )
})
onBeforeUnmount(() => release?.())
</script>

<template>
  <component
    :is="skill.text ? 'button' : 'p'"
    ref="row"
    class="skill"
    :class="{ blank: !skill.level, shown }"
    :type="skill.text ? 'button' : undefined"
    :tabindex="skill.text ? (current ? 0 : -1) : undefined"
    :aria-expanded="skill.text ? pinned : undefined"
    :style="{ '--level': skill.level, '--best': best }"
    @click="skill.text && emit('pin')"
    @keydown="emit('walk', $event)"
  >
    <span class="skill-name"
      ><template v-for="(word, index) in words(skill.name)" :key="index"
        ><wbr v-if="index" />{{ word }}</template
      ></span
    >
    <b class="skill-level"><span class="spoken">, level </span>{{ skill.level }}</b>
    <span v-if="skill.level" class="lamps" aria-hidden="true"
      ><span v-for="lamp in best > countable ? 1 : skill.level" :key="lamp" class="lamp"></span
    ></span>
  </component>
</template>
