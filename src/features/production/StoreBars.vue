<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { amount, type Draw, type ProductionModel, type ShownStore } from './model'

// Replaces the glasses when the window is too narrow to show them beside the queue.
const props = defineProps<{
  stores: readonly ShownStore[]
  draws: readonly (readonly Draw[])[]
  link: ProductionModel['materials']
}>()
const bars = computed(() =>
  props.stores.map((store, index) => {
    const draws = props.draws.map((row) => row[index])
    const short = draws.reduce((sum, draw) => sum + (draw?.short ?? 0), 0)
    const needed = draws.reduce((sum, draw) => sum + (draw?.need ?? 0), 0)
    const left = draws.at(-1)?.after ?? store.held ?? 0
    return {
      ...store,
      short,
      needed,
      left,
      // The share of the stock that each project takes. Row 0 is the
      // project in work, which gets no number.
      parts: draws.flatMap((draw, row) => {
        const taken = draw ? draw.before - draw.after : 0
        return taken && store.held ? [{ row, share: (taken / store.held) * 100 }] : []
      }),
    }
  }),
)
</script>

<template>
  <section class="store-bars" aria-labelledby="store-bars-name">
    <h2 id="store-bars-name">Materials here</h2>
    <ul>
      <li v-for="bar in bars" :key="bar.name" :data-tone="bar.tone">
        <span>{{ bar.name }}</span>
        <b :class="{ unlisted: bar.held === null }"
          >{{ bar.held === null ? 'Not listed' : amount(bar.held)
          }}<small v-if="bar.held !== null">&nbsp;{{ bar.unit }}</small></b
        >
        <span v-if="bar.held === null" class="bar-left">{{ amount(bar.needed) }} needed</span>
        <span v-else class="bar-left" :class="{ dry: bar.short }"
          >{{ amount(bar.short || bar.left) }} {{ bar.short ? 'short' : 'left' }}</span
        >
        <span class="bar" :class="{ unlisted: bar.held === null }" aria-hidden="true"
          ><i v-for="part in bar.parts" :key="part.row" :style="{ inlineSize: part.share + '%' }"
            ><template v-if="part.row && part.share > 7">{{ part.row }}</template></i
          ><i v-if="bar.left" class="rest" :style="{ flex: 1 }"></i
        ></span>
      </li>
    </ul>
    <a v-if="link" class="to-stores" :href="link.href"
      >{{ link.label }}<UiIcon name="right" :size="15"
    /></a>
  </section>
</template>
