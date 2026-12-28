<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef } from 'vue'
import { opensAsSheet } from '../../integration/floating'
import SkillReading from './SkillReading.vue'
import SkillRow from './SkillRow.vue'
import { best, neighbor, type SkillGroup } from './model'

const props = defineProps<{ groups: readonly SkillGroup[] }>()
const sheet = useTemplateRef<HTMLElement>('sheet')
interface Open {
  readonly key: string
  readonly anchor: HTMLElement
  readonly pinned: boolean
}
const opened = shallowRef<Open | null>(null)
const cursor = ref('')

const entries = computed(() =>
  props.groups.flatMap(({ name: group, skills }) =>
    skills.map((skill) => ({ key: `${group}/${skill.name}`, group, skill })),
  ),
)
const readable = computed(() => entries.value.filter(({ skill }) => skill.text))
const top = computed(() => best(props.groups))
const reach = computed(() =>
  readable.value.some(({ key }) => key === cursor.value)
    ? cursor.value
    : (readable.value[0]?.key ?? ''),
)
const reading = computed(() => readable.value.find(({ key }) => key === opened.value?.key))

const keys = () => Array.from(sheet.value?.querySelectorAll<HTMLElement>('button.skill') ?? [])
const rowOf = (key: string) => keys()[readable.value.findIndex((entry) => entry.key === key)]

function open(key: string, pinned: boolean) {
  const anchor = rowOf(key)
  if (!anchor || (!pinned && opened.value?.pinned)) return
  cursor.value = key
  opened.value = { key, anchor, pinned }
  // On a phone the panel covers the lower part of the screen, so the row scrolls out from under it.
  if (pinned && opensAsSheet())
    nextTick(() => anchor.scrollIntoView({ block: 'nearest', behavior: 'instant' })).catch(
      reportError,
    )
}
function pin(key: string) {
  if (opened.value?.pinned && opened.value.key === key) opened.value = null
  else open(key, true)
}
function leave(key: string) {
  if (opened.value?.key === key && !opened.value.pinned) opened.value = null
}
function close(restore: boolean) {
  const { anchor, pinned } = opened.value ?? {}
  opened.value = null
  if (restore && pinned) anchor?.focus({ preventScroll: true })
}

function walk(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const rows = keys()
  const from = rows.findIndex((row) => row === event.target)
  const next = neighbor(
    rows.map((row) => row.getBoundingClientRect()),
    from,
    event.key,
  )
  const entry = readable.value[next]
  if (from < 0 || !entry) return
  event.preventDefault()
  cursor.value = entry.key
  rows[next]?.focus()
}
</script>

<template>
  <section ref="sheet" class="sheet" aria-label="Skills">
    <section v-for="group in groups" :key="group.name" class="bay" :aria-label="group.name">
      <h2>{{ group.name }}</h2>
      <SkillRow
        v-for="skill in group.skills"
        :key="skill.name"
        :skill="skill"
        :best="top"
        :current="reach === `${group.name}/${skill.name}`"
        :shown="opened?.key === `${group.name}/${skill.name}`"
        :pinned="opened?.key === `${group.name}/${skill.name}` && opened.pinned"
        @walk="walk"
        @peek="open(`${group.name}/${skill.name}`, false)"
        @leave="leave(`${group.name}/${skill.name}`)"
        @pin="pin(`${group.name}/${skill.name}`)"
      />
    </section>
    <!-- After the rows, so Tab goes from the pinned skill to its close button. -->
    <SkillReading
      v-if="opened && reading"
      :skill="reading.skill"
      :group="reading.group"
      :anchor="opened.anchor"
      :pinned="opened.pinned"
      @close="close"
    />
    <p class="spoken" role="status">
      {{ reading && opened ? `${reading.skill.name}. ${reading.skill.text}` : '' }}
    </p>
  </section>
</template>
