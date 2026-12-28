<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useScreenKeys } from '../screens/keys'
import UiIcon from '../../ui/UiIcon.vue'
import EmptyView from '../screens/EmptyView.vue'
import OriginalWay from '../screens/OriginalWay.vue'
import MemberPlate from './MemberPlate.vue'
import { matching, type Act, type Member, type PartyModel } from './model'

const props = defineProps<{ model: PartyModel; checked: ReadonlySet<number> }>()
const emit = defineEmits<{
  press: [run: () => void]
  act: [member: Member, act: Act]
  aim: [member: Member | null]
}>()
const query = defineModel<string>('query', { required: true })

const total = computed(() =>
  props.model.near.reduce((sum, section) => sum + section.members.length, 0),
)
/** A short list has no search field, and then a leftover query must not filter it. */
const searching = computed(() => total.value > 6)
const sections = computed(() =>
  props.model.near.map((section) => {
    const shown = matching(section.members, searching.value ? query.value : '')
    return { ...section, shown, narrowed: shown.length < section.members.length }
  }),
)

/** Up and down move to the same control of the next person. */
const list = useTemplateRef<HTMLElement>('list')
useScreenKeys((event) => {
  const way = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  const [from] = event.composedPath()
  if (!way || event.altKey || event.ctrlKey || event.metaKey || !(from instanceof HTMLElement))
    return
  const row = from.closest('.row')
  if (!row) return
  const rows = Array.from(list.value?.querySelectorAll('.row') ?? [])
  const kind = ['.check-key', '.act', '.sign', 'a'].find((name) => from.matches(name)) ?? 'a'
  const next = rows[rows.indexOf(row) + way]?.querySelector<HTMLElement>(kind)
  event.preventDefault()
  next?.focus()
})
</script>

<template>
  <section ref="list" class="near" aria-labelledby="near-name">
    <header class="part-head">
      <h2 id="near-name">Here, not in your party</h2>
      <label v-if="searching" class="text-field"
        ><UiIcon name="search" :size="16" /><span class="spoken">Find someone here</span
        ><input
          v-model="query"
          type="search"
          autocomplete="off"
          placeholder="Name, job, race, owner"
          @keydown.stop
      /></label>
    </header>
    <section
      v-for="section in sections"
      :key="section.name"
      class="group"
      :aria-label="section.name || 'Others'"
    >
      <header v-if="section.members.length || section.unread" class="group-head">
        <h3>{{ section.name || 'Others' }}</h3>
        <span v-if="section.members.length" class="group-count"
          ><template v-if="section.narrowed">{{ section.shown.length }} of </template
          >{{ section.members.length }}</span
        >
        <button
          v-if="section.all && !section.narrowed"
          class="quiet"
          type="button"
          @click="emit('press', section.all.press)"
        >
          Select all
        </button>
      </header>
      <ul v-if="section.shown.length" class="rows">
        <MemberPlate
          v-for="member in section.shown"
          :key="member.key"
          :member="member"
          :checked="checked.has(member.key)"
          :free="model.free"
          @press="emit('press', $event)"
          @act="emit('act', member, $event)"
          @aim="emit('aim', $event ? member : null)"
        />
      </ul>
      <p v-else-if="section.members.length" class="nobody">
        Nobody matches.
        <button class="quiet" type="button" @click="query = ''">Show all</button>
      </p>
      <p v-else-if="section.unread" class="nobody">This list is on <OriginalWay /> only.</p>
      <EmptyView v-else-if="sections.length === 1" mark="Party" :lines="[section.empty]" />
      <p v-else class="nobody">{{ section.empty }}</p>
    </section>
  </section>
</template>
