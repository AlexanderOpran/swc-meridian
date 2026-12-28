<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import LetterKeys from './LetterKeys.vue'
import ProseLine from './ProseLine.vue'
import SenderFace from './SenderFace.vue'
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

const bar = useTemplateRef<HTMLElement>('bar')
const head = useTemplateRef<HTMLElement>('head')
/** True while the letter fills the screen. The keys then stand below it, in reach of a thumb. */
const narrow = ref(false)
// The stylesheet shows the bar only in a narrow window, so the width limit is written only there.
function measure() {
  if (bar.value) narrow.value = getComputedStyle(bar.value).display !== 'none'
}
let watcher: ResizeObserver | undefined
onMounted(() => {
  measure()
  if (!head.value || typeof ResizeObserver === 'undefined') return
  watcher = new ResizeObserver(measure)
  watcher.observe(head.value)
})
onBeforeUnmount(() => watcher?.disconnect())
const when = computed(() => {
  const { at, time } = props.letter
  if (at === null) return time
  return [dayName(at, props.now), clock(at), nearDay(at, props.now)].filter(Boolean).join(', ')
})
</script>

<template>
  <article ref="paper" class="letter" tabindex="-1" :aria-label="`${letter.says} ${letter.who}`">
    <div ref="bar" class="letter-bar">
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
    <LetterKeys v-if="!narrow" :letter="letter" @remove="emit('remove')" />
    <header ref="head" class="letter-head">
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
    <!-- A long letter scrolls inside its sheet, so the keyboard needs a stop here. -->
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
    <LetterKeys v-if="narrow" :letter="letter" @remove="emit('remove')" />
  </article>
</template>
