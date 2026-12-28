<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import ArtCanvas from '../screens/ArtCanvas.vue'
import LoadMeter from '../screens/LoadMeter.vue'
import type { Gear } from './model'

// The facts that the game folds under Info. They are in the page already, so nothing is requested.
const props = defineProps<{ gear: Gear | null; opener: HTMLElement | null }>()
const emit = defineEmits<{ close: [] }>()
const panel = useTemplateRef<HTMLElement>('panel')

watch(
  () => props.gear?.key,
  (key) => {
    if (key === undefined) return
    nextTick(() => {
      if (props.opener) panel.value?.showPopover({ source: props.opener })
    }).catch(reportError)
  },
)
function toggled(event: ToggleEvent) {
  if (event.newState === 'closed') emit('close')
}
</script>

<template>
  <section
    v-if="gear"
    :key="gear.key"
    ref="panel"
    class="reading"
    popover="auto"
    :aria-label="'Info on ' + gear.name"
    @toggle="toggled"
  >
    <header>
      <span class="reading-art"><ArtCanvas :paint="gear.paint" /></span>
      <div>
        <h3>{{ gear.name }}</h3>
        <a v-if="gear.rules" :href="gear.rules">{{ gear.type }}</a>
        <span v-else>{{ gear.type }}</span>
      </div>
      <button
        class="close-key key"
        type="button"
        aria-label="Close info"
        title="Close info"
        @click="panel?.hidePopover()"
      >
        <UiIcon name="close" :size="15" />
      </button>
    </header>
    <div v-if="gear.holds" class="reading-holds">
      <LoadMeter label="Holds" unit="kg" :load="gear.holds.weight" />
      <LoadMeter label="Holds" unit="m³" :load="gear.holds.volume" />
    </div>
    <p v-if="gear.flavor" class="reading-flavor">{{ gear.flavor }}</p>
    <div class="reading-stats">
      <section v-for="group in gear.stats" :key="group.name">
        <h4 v-if="group.name">{{ group.name }}</h4>
        <dl>
          <div v-for="fact in group.facts" :key="fact.label + fact.value">
            <dt>{{ fact.label }}</dt>
            <dd>
              <a v-if="fact.href" :href="fact.href">{{ fact.value }}</a
              ><template v-else>{{ fact.value }}</template>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  </section>
</template>
