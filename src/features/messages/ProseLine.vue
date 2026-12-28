<script setup lang="ts">
import type { Line, Span } from './model'

const props = defineProps<{ line: Line }>()

/** A link can have several parts. The site follows the last one, unless the text names it. */
function siteAfter(span: Span, index: number): string {
  const { link } = span
  if (!link?.away || props.line[index + 1]?.link === link) return ''
  return span.text.toLowerCase().includes(link.away) ? '' : link.away
}
</script>

<template>
  <template v-for="(span, index) in line" :key="index"
    ><a
      v-if="span.link"
      :class="{ strong: span.strong }"
      :href="span.link.href"
      :target="span.link.target || undefined"
      rel="noopener noreferrer nofollow"
      >{{ span.text }}</a><b v-else-if="span.strong">{{ span.text }}</b
    ><template v-else>{{ span.text }}</template
    ><small v-if="siteAfter(span, index)" class="site">{{ ' ' + siteAfter(span, index) }}</small>
  </template>
</template>
