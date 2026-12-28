<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ProseLine from './ProseLine.vue'
import SenderFace from './SenderFace.vue'
import WayKey from './WayKey.vue'
import { clock, counted, dayName, nearDay, type Letter } from './model'

const props = defineProps<{
  letter: Letter
  now: number | null
  newer: boolean
  older: boolean
}>()
const emit = defineEmits<{
  back: []
  step: [by: 1 | -1]
  remove: []
  original: [event: MouseEvent]
}>()
const paper = useTemplateRef<HTMLElement>('paper')
const text = useTemplateRef<HTMLElement>('text')
defineExpose({
  focus: () => paper.value?.focus({ preventScroll: true }),
  top: () => text.value?.scrollTo({ top: 0, behavior: 'instant' }),
})

const when = computed(() => {
  const { at, time } = props.letter
  if (at === null) return time
  return [dayName(at, props.now), clock(at), nearDay(at, props.now)].filter(Boolean).join(', ')
})
</script>

<template>
  <article ref="paper" class="letter" tabindex="-1" :aria-label="`${letter.says} ${letter.who}`">
    <div class="letter-bar">
      <button class="quiet" type="button" @click="emit('back')">
        <UiIcon name="left" :size="17" />Messages
      </button>
      <button class="secondary" type="button" :disabled="!newer" @click="emit('step', -1)">
        Newer
      </button>
      <button class="secondary" type="button" :disabled="!older" @click="emit('step', 1)">
        Older
      </button>
    </div>
    <header class="letter-head">
      <SenderFace :key="letter.key" :name="letter.who" :face="letter.face" />
      <h2>
        <a v-if="letter.profile" :href="letter.profile">{{ letter.who }}</a>
        <template v-else>{{ letter.who }}</template>
      </h2>
      <p class="letter-facts">
        <span v-if="letter.role">{{ letter.role }}</span>
        <span>{{ when }}</span>
        <span v-if="letter.pictures">{{ counted(letter.pictures, 'picture') }}</span>
      </p>
      <button
        v-if="letter.decorated"
        class="secondary letter-original"
        type="button"
        @click="emit('original', $event)"
      >
        <UiIcon name="external" :size="15" />Original letter
      </button>
    </header>
    <!-- A long letter scrolls inside its sheet, so the keyboard has to reach it. -->
    <div ref="text" class="letter-text" tabindex="0" role="region" aria-label="Text">
      <div class="letter-column">
        <template v-for="(block, index) in letter.blocks" :key="index">
          <hr v-if="block.kind === 'rule'" />
          <component :is="block.kind === 'heading' ? 'h3' : 'p'" v-else :class="block.kind">
            <template v-for="(line, at) in block.lines" :key="at"
              ><br v-if="at" /><ProseLine :line="line"
            /></template>
          </component>
        </template>
        <p v-if="!letter.blocks.length" class="none">This letter has no words, only pictures.</p>
      </div>
    </div>
    <footer class="letter-foot">
      <WayKey v-if="letter.reply" class="primary" :way="letter.reply"
        ><UiIcon name="edit" :size="16"
      /></WayKey>
      <WayKey v-for="way in letter.ways" :key="way.label" class="secondary" :way="way" />
      <button
        v-if="letter.remove"
        class="key danger"
        type="button"
        :disabled="!letter.remove.enabled"
        @click="$event.detail > 1 || emit('remove')"
      >
        <UiIcon name="delete" :size="16" />{{ letter.remove.label }}
      </button>
    </footer>
  </article>
</template>
