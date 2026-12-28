<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import EmptyView from '../screens/EmptyView.vue'
import KindSign from './KindSign.vue'
import PhraseLine from './PhraseLine.vue'
import ProseLine from './ProseLine.vue'
import WayKey from './WayKey.vue'
import {
  clock,
  dayName,
  groupDays,
  headlineOf,
  isNew,
  nearDay,
  type Choice,
  type EventsModel,
} from './model'

const props = defineProps<{ model: EventsModel }>()
const groups = computed(() => groupDays(props.model.events))
const headline = computed(() => headlineOf(props.model))
// The first event from before the last visit. Undefined when nothing above it is newer.
const border = computed(() => {
  const { events, seen } = props.model
  const index = events.findIndex((event) => !isNew(event, seen))
  return index > 0 ? events[index]?.key : undefined
})

// Up to five options become keys. A longer list stays a select.
const isOpen = (choice: Choice) => choice.options.length <= 5
function pick(choice: Choice, event: Event) {
  if (event.target instanceof HTMLSelectElement) choice.pick(event.target.selectedIndex)
}
function type(event: Event, set: (value: string) => void) {
  if (event.target instanceof HTMLInputElement) set(event.target.value)
}
</script>

<template>
  <div class="log">
    <nav class="tabs" aria-label="Event lists">
      <a
        v-for="tab in model.tabs"
        :key="tab.label"
        class="tab"
        :class="{ fresh: tab.count }"
        :href="tab.href"
        :title="`${tab.count} ${tab.label}`"
        :aria-current="tab.current ? 'page' : undefined"
        >{{ tab.name }}<b v-if="tab.count">{{ tab.count.toLocaleString('en-US') }}</b></a
      >
    </nav>
    <div class="board">
      <header class="board-head">
        <p class="board-lead"><b>{{ headline.lead }}</b> {{ headline.rest }}</p>
        <nav v-if="model.forms.length" class="choice" aria-label="Form">
          <a
            v-for="form in model.forms"
            :key="form.label"
            class="key"
            :href="form.href"
            :aria-current="form.current ? 'page' : undefined"
            >{{ form.label }}</a
          >
        </nav>
        <template v-for="choice in model.choices" :key="choice.name">
          <div v-if="isOpen(choice)" class="choice" role="group" :aria-label="choice.name">
            <button
              v-for="(option, index) in choice.options"
              :key="option"
              class="key"
              type="button"
              :aria-pressed="choice.chosen === index"
              @click="choice.chosen === index || choice.pick(index)"
            >
              {{ option }}
            </button>
          </div>
          <label v-else class="filter-field" :class="{ set: choice.chosen > 0 }"
            ><UiIcon name="filter" :size="16" /><span class="spoken">{{ choice.name }}</span
            ><select :value="choice.chosen" @change="pick(choice, $event)">
              <option v-for="(option, index) in choice.options" :key="index" :value="index">
                {{ option }}
              </option></select
            ><UiIcon name="down" :size="15"
          /></label>
        </template>
      </header>
      <!-- The list scrolls inside its board, so the keyboard needs a stop here. -->
      <div class="lines" tabindex="0" role="region" aria-label="List">
        <section v-for="group in groups" :key="group.id" class="lines-day">
          <h2 class="day">
            <template v-if="group.at === null">Time not known</template>
            <template v-else
              >{{ dayName(group.at, model.now) }}
              <small>{{ nearDay(group.at, model.now) }}</small></template
            >
          </h2>
          <ol>
            <template v-for="event in group.entries" :key="event.key">
              <li v-if="event.key === border && model.seen !== null" class="seen-line">
                Before your last visit, {{ dayName(model.seen, model.now) }},
                {{ clock(model.seen) }}
              </li>
              <li class="event" :class="{ fresh: isNew(event, model.seen) }">
                <span class="event-time">{{ event.time }}</span>
                <span class="event-kind"
                  ><KindSign :kind="event.kind" :icon="event.icon" />{{ event.kind }}</span
                >
                <PhraseLine v-if="event.phrase" :event="event" />
                <span class="event-words"
                  ><ProseLine :line="event.words" /><small v-if="event.place.length" class="site"
                    ><ProseLine :line="event.place" /></small
                ></span>
              </li>
            </template>
          </ol>
        </section>
        <EmptyView
          v-if="!model.events.length"
          class="on-panel"
          mark="Events"
          :lines="model.notes.length ? model.notes : ['No events in this list.']"
        />
      </div>
      <footer v-if="model.pages.length || model.seek" class="board-foot">
        <WayKey v-for="way in model.pages" :key="way.label" class="key" :way="way" />
        <form v-if="model.seek" class="seek" @submit.prevent="model.seek.go.press()">
          <span>See Events</span>
          <label class="text-field"
            ><span class="spoken">From</span
            ><input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              :value="model.seek.from"
              @change="type($event, model.seek.setFrom)"
          /></label>
          <span aria-hidden="true">–</span>
          <label class="text-field"
            ><span class="spoken">To</span
            ><input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              :value="model.seek.to"
              @change="type($event, model.seek.setTo)"
          /></label>
          <button class="key" type="submit">{{ model.seek.go.label }}</button>
        </form>
      </footer>
    </div>
  </div>
</template>
