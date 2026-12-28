<script setup lang="ts">
import { computed } from 'vue'
import CoursePin from '../screens/CoursePin.vue'
import { byThreat, rangeOf, same, words, type GroundMap, type Spot } from './model'

const props = defineProps<{
  map: GroundMap
  goal: Spot | null
  /** Rows are buttons that set the goal. False during a walk, when they only inform. */
  sets: boolean
}>()
const lit = defineModel<Spot | null>('lit', { required: true })
const emit = defineEmits<{ press: [spot: Spot] }>()
const contacts = computed(() => byThreat(props.map.contacts, props.map.here))
const where = (at: Spot) =>
  same(at, props.map.here)
    ? 'Your square'
    : props.map.here
      ? `Range ${rangeOf(props.map.here, at)}`
      : ''
</script>

<template>
  <section class="contacts" aria-label="On the map">
    <h2>On the map</h2>
    <ul>
      <li v-for="contact in contacts" :key="contact.key">
        <component
          :is="sets ? 'button' : 'div'"
          class="contact-row"
          :type="sets ? 'button' : undefined"
          :aria-pressed="sets ? same(goal, contact.at) : undefined"
          :class="{ key: sets, lit: same(lit, contact.at) }"
          @click="sets && emit('press', contact.at)"
          @focus="lit = contact.at"
          @blur="lit = null"
          @pointerenter="lit = contact.at"
          @pointerleave="lit = null"
        >
          <span
            class="contact-plate"
            :class="contact.stance"
            :style="{ backgroundImage: contact.image }"
          ></span>
          <span class="contact-name">{{ contact.name }}<small>{{ where(contact.at) }}</small></span>
          <span class="contact-at">{{ words(contact.at) }}</span>
          <CoursePin v-if="sets" :size="22" />
        </component>
      </li>
    </ul>
  </section>
</template>
