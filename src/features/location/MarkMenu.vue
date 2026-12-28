<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import type { MarkChoice, Sight } from './model'

const props = defineProps<{ sight: Sight }>()
const id = computed(() => 'mark-' + props.sight.key)
/** The choices grouped by stance, in the page's order. */
const rows = computed(() => {
  const found = new Map<string, MarkChoice[]>()
  for (const choice of props.sight.marks)
    found.set(choice.stance, [...(found.get(choice.stance) ?? []), choice])
  return [...found.values()]
})
function choose(event: MouseEvent, choice: MarkChoice) {
  if (event.currentTarget instanceof HTMLElement)
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
  choice.press()
}
</script>

<template>
  <span v-if="sight.mark" class="page-menu mark-menu">
    <component
      :is="sight.marks.length ? 'button' : 'span'"
      class="mark-key"
      v-bind="
        sight.marks.length
          ? {
              type: 'button',
              popovertarget: id,
              title: 'Change how you mark ' + sight.name,
            }
          : {}
      "
    >
      <i class="lamp" :class="[sight.mark.stance, sight.mark.shade]"></i>{{ sight.mark.label
      }}<UiIcon v-if="sight.marks.length" name="down" :size="12" />
    </component>
    <span
      v-if="sight.marks.length"
      :id="id"
      class="page-links marks"
      popover="auto"
      role="group"
      :aria-label="'Mark ' + sight.name + ' as'"
    >
      <span v-for="row in rows" :key="row[0]?.label" class="mark-row">
        <button
          v-for="choice in row"
          :key="choice.label"
          type="button"
          :class="{ plain: !choice.shade }"
          :aria-pressed="choice.label === sight.mark.label"
          :title="choice.label"
          @click="choose($event, choice)"
        >
          <i class="lamp" :class="[choice.stance, choice.shade]"></i
          ><span :class="{ spoken: choice.shade }">{{ choice.label }}</span>
        </button>
      </span>
    </span>
  </span>
</template>
