<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import { amount, glassPath, type Draw, type ProductionModel, type ShownStore } from './model'

const props = defineProps<{
  stores: readonly ShownStore[]
  /** The project in work, then the queue, then the project in the form. */
  draws: readonly (readonly Draw[])[]
  /** True when the form states what its project needs. */
  drafted: boolean
  /** The row of the project under the pointer or with the focus. */
  aim: number | null
  link: ProductionModel['materials']
}>()

const glasses = computed(() =>
  props.stores.map((store, index) => {
    const part = (value: number) => (store.held ? value / store.held : 0)
    const draws = props.draws.map(
      (row) => row[index] ?? { before: 0, need: 0, after: 0, short: 0, unknown: false },
    )
    const [front, ...rest] = draws
    const draft = rest.pop()
    const queue = rest
    const start = part(front?.after ?? 0)
    const end = part(queue.at(-1)?.after ?? front?.after ?? 0)
    const short = draws.reduce((sum, draw) => sum + draw.short, 0)
    const needed = draws.reduce((sum, draw) => sum + draw.need, 0)
    return {
      ...store,
      queue,
      front,
      draft,
      short,
      needed,
      head: glassPath([part(front?.before ?? 0), start]),
      body: glassPath([start, ...queue.map((draw) => part(draw.after))]),
      tail: glassPath([end, end]),
      ghost: glassPath([end, part(draft?.after ?? 0)]),
      level: start,
      left: draft?.after ?? 0,
    }
  }),
)
const rows = computed(() => Math.max(1, props.draws.length - 2))
</script>

<template>
  <section class="stores" aria-label="Materials here" :style="{ '--glasses': stores.length }">
    <div class="glass-heads">
      <p v-for="glass in glasses" :key="glass.name" :data-tone="glass.tone">
        <span>{{ glass.name }}</span
        ><b :class="{ unlisted: glass.held === null }"
          >{{ glass.held === null ? 'Not listed' : amount(glass.held)
          }}<small v-if="glass.held !== null">&nbsp;{{ glass.unit }}</small></b
        >
      </p>
    </div>
    <div class="glass-run front-run" aria-hidden="true">
      <div
        v-for="glass in glasses"
        :key="glass.name"
        class="glass"
        :class="{ unlisted: glass.held === null }"
        :data-tone="glass.tone"
      >
        <svg class="glass-fill" viewBox="0 0 100 10" preserveAspectRatio="none">
          <path :d="glass.head" />
        </svg>
        <span v-if="glass.front?.need" class="glass-need" :class="{ dry: glass.front.short }">{{
          amount(glass.front.need)
        }}</span>
      </div>
    </div>
    <div class="glass-run head-run" aria-hidden="true">
      <div
        v-for="glass in glasses"
        :key="glass.name"
        class="glass"
        :class="{ unlisted: glass.held === null }"
        :data-tone="glass.tone"
      >
        <svg class="glass-fill" viewBox="0 0 100 10" preserveAspectRatio="none">
          <path :d="glassPath([glass.level, glass.level])" />
        </svg>
      </div>
    </div>
    <div class="glass-run body-run" aria-hidden="true">
      <div
        v-for="glass in glasses"
        :key="glass.name"
        class="glass"
        :class="{ unlisted: glass.held === null }"
        :data-tone="glass.tone"
      >
        <svg
          v-if="glass.queue.length"
          class="glass-fill"
          :viewBox="`0 0 100 ${rows * 10}`"
          preserveAspectRatio="none"
        >
          <path :d="glass.body" />
        </svg>
        <span
          v-for="(draw, row) in glass.queue"
          :key="row"
          class="glass-need"
          :class="{ dry: draw.short, aimed: aim === row }"
          :style="{ '--at': row }"
        >
          {{ draw.need ? amount(draw.need) : '' }}
        </span>
      </div>
    </div>
    <div class="glass-run tail-run">
      <div
        v-for="glass in glasses"
        :key="glass.name"
        class="glass"
        :class="{ unlisted: glass.held === null }"
        :data-tone="glass.tone"
      >
        <svg class="glass-fill" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
          <path v-if="drafted" class="glass-ghost" :d="glass.tail" />
          <path :d="drafted ? glass.ghost : glass.tail" />
        </svg>
        <span class="glass-left" :class="{ dry: glass.short }"
          ><span class="spoken">{{ glass.name }} </span
          ><b>{{ amount(glass.held === null ? glass.needed : glass.short || glass.left) }}</b
          ><small>{{
            glass.held === null ? 'needed' : glass.short ? 'short' : 'left'
          }}</small></span
        >
      </div>
      <a v-if="link" class="to-stores" :href="link.href"
        >{{ link.label }}<UiIcon name="right" :size="15"
      /></a>
    </div>
  </section>
</template>
