<script setup lang="ts">
import { nextTick, useId, useTemplateRef, watch } from 'vue'
import UiIcon from '../../ui/UiIcon.vue'
import FormFields from './FormFields.vue'
import FormRefusal from './FormRefusal.vue'
import type { ProductionModel } from './model'
import { useSave } from './save'
import WorkIcon from './WorkIcon.vue'

const props = defineProps<{ model: ProductionModel }>()
const id = useId()
const title = useTemplateRef<HTMLElement>('title')
const change = useTemplateRef<HTMLElement>('change')
const fields = useTemplateRef<{ focus: () => void }>('fields')
const press = useTemplateRef<HTMLElement>('press')
const stay = useTemplateRef<HTMLElement>('stay')
const { save, settle, ready, refusal } = useSave(
  () => props.model.front?.form,
  () => props.model.notice,
)
const signs = {
  running: 'lamp',
  paused: 'pause',
  halted: 'stop',
  aborting: 'stop',
  idle: 'lamp',
} as const

watch(
  () => !!props.model.front?.form,
  async (open) => {
    await nextTick()
    if (open) fields.value?.focus()
    else (change.value ?? title.value)?.focus()
  },
)
// The question takes the focus and returns it. After an abort its
// button is gone, so the title gets the focus.
watch(
  () => !!props.model.abort?.question,
  async (asking) => {
    await nextTick()
    if (asking) stay.value?.focus()
    else (press.value ?? title.value)?.focus()
  },
)
</script>

<template>
  <section class="front" :class="model.flow" :aria-labelledby="id">
    <div class="front-name">
      <h2 :id="id" ref="title" class="front-title" tabindex="-1">
        {{ model.front?.name ?? model.status }}
      </h2>
      <p v-if="model.front">{{ model.front.quantity }}</p>
    </div>
    <p v-if="model.front" class="signal">
      <WorkIcon class="signal-state" :name="signs[model.flow]" :size="20" />
      <span
        ><b class="signal-state">{{ model.status }}</b>{{ ' '
        }}<span v-if="model.front.remaining" class="when"
          >done {{ model.front.remaining }}</span
        ></span
      >
      <span v-if="model.front.due" class="signal-due">{{ model.front.due }}</span>
    </p>
    <p v-if="!model.front" class="front-facts">Add a project below. It moves in here and begins.</p>
    <p v-if="model.reason" class="front-reason">{{ model.reason.text }}</p>
    <p v-if="model.front?.workers" class="front-facts">{{ model.front.workers }}</p>
    <form v-if="model.front?.form" class="front-form" @submit.prevent="save" @input="settle">
      <FormFields ref="fields" :fields="model.front.form.fields" @changed="settle" />
      <button class="primary" type="submit" :disabled="!ready">
        {{ model.front.form.save.label }}
      </button>
      <button
        v-if="model.front.form.cancel"
        class="quiet"
        type="button"
        aria-keyshortcuts="Escape"
        @click="model.front.form.cancel.press()"
      >
        {{ model.front.form.cancel.label }}
      </button>
      <FormRefusal :refusal="refusal" />
    </form>
    <div
      v-else-if="model.abort?.question"
      class="ask"
      role="alertdialog"
      :aria-labelledby="id + 'q'"
    >
      <p :id="id + 'q'">{{ model.abort.question.text }}</p>
      <button
        ref="stay"
        class="secondary"
        type="button"
        aria-keyshortcuts="Escape"
        @click="model.abort.question.no.press()"
      >
        {{ model.abort.question.no.label }}
      </button>
      <button class="primary danger" type="button" @click="model.abort.question.yes.press()">
        {{ model.abort.question.yes.label }}
      </button>
    </div>
    <div v-else class="front-moves">
      <button
        v-if="model.turn"
        :class="model.flow === 'running' || model.reason ? 'secondary' : 'primary'"
        type="button"
        :disabled="!model.turn.enabled"
        @click="model.turn.press()"
      >
        <WorkIcon :name="model.flow === 'running' ? 'pause' : 'play'" :size="16" />{{
          model.turn.label
        }}
      </button>
      <button
        v-if="model.front?.edit"
        ref="change"
        class="secondary"
        type="button"
        :disabled="!model.front.edit.enabled"
        @click="model.front.edit.press()"
      >
        {{ model.front.edit.label }}
      </button>
      <button
        v-if="model.front?.later"
        class="secondary"
        type="button"
        :disabled="!model.front.later.enabled"
        @click="model.front.later.press()"
      >
        <UiIcon name="down" :size="16" />Later<span class="spoken">, move behind the next</span>
      </button>
      <span v-if="model.front?.remove || model.abort" class="front-end">
        <button
          v-if="model.front?.remove"
          class="key danger"
          type="button"
          :disabled="!model.front.remove.enabled"
          @click="model.front.remove.press()"
        >
          {{ model.front.remove.label }}<span class="spoken"> {{ model.front.name }}</span>
        </button>
        <button
          v-if="model.abort"
          ref="press"
          class="key danger"
          type="button"
          :disabled="!model.abort.control.enabled"
          @click="model.abort.control.press()"
        >
          {{ model.abort.control.label }}
        </button>
      </span>
    </div>
  </section>
</template>
