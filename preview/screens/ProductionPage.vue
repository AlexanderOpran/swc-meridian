<script setup lang="ts">
// Fictional markup that follows the public rules. Only a paused or waiting project can be moved,
// changed or removed, and materials are taken when a project begins.
import { computed, reactive, ref } from 'vue'
import { illustration } from '../equipment'
import { previewLink } from '../theme'
import * as data from './production-data'
import type { Job } from './production-data'

const props = defineProps<{ scenario: string | null }>()
const cards = data.cards(props.scenario)
const works = ref(data.works(props.scenario, cards))
const answer = ref({ text: '', warning: false })
const asking = ref(false)
const editing = ref('')
const draft = reactive({ quantity: '', workers: '' })
const fresh = reactive({ card: '', quantity: '', workers: '12' })
let added = 0

const front = computed(() => works.value.jobs[0])
const free = computed(() => data.crew - (front.value?.begun ? front.value.workers : 0))
const loose = computed(() => works.value.state === 'paused' || works.value.state === 'halted')
const elapsed = computed(() => {
  const job = front.value
  return job ? data.takes(job) - data.remaining(job) : 0
})
const returned = computed(() => Math.max(0, 100 - (front.value?.share ?? 0) - 10))

const status = computed(
  () =>
    ({
      running: 'In production',
      paused: 'Paused',
      halted: 'Stopped',
      aborting: 'Being aborted',
      idle: 'Nothing in production',
    })[works.value.state],
)
function shortage(job: Job) {
  const need = data.lacking(job, works.value.stock)
  if (!need || job.begun) return ''
  const held = works.value.stock[need.name] ?? 0
  return `${job.card.name} needs ${need.amount.toLocaleString('en-US')} kg of ${need.name}. The facility holds ${held.toLocaleString('en-US')} kg.`
}
const reason = computed(() => {
  const { state } = works.value
  const job = front.value
  if (!job) return ''
  if (state === 'halted') return shortage(job) || `${job.card.name} can start.`
  if (state === 'paused' && job.begun) return 'The workers stay assigned.'
  return ''
})

/**
 * Minutes until each project ends. NaN while nothing runs and
 * from the first project that can't begin.
 */
const due = computed(() => {
  const { state, jobs, stock } = works.value
  const left = { ...stock }
  let at = state === 'running' ? 0 : Number.NaN
  return jobs.map((job) => {
    if (!job.begun) {
      if (data.lacking(job, left)) at = Number.NaN
      for (const { name, amount } of data.needs(job)) left[name] = (left[name] ?? 0) - amount
    }
    at += data.remaining(job)
    return at
  })
})
const card = computed(() => cards.find(({ id }) => id === fresh.card))
const planned = computed(() => {
  const quantity = Number(fresh.quantity)
  const workers = Number(fresh.workers)
  return card.value && quantity > 0 && workers > 0
    ? { card: card.value, quantity, workers }
    : undefined
})

function say(text: string, warning = false) {
  answer.value = { text, warning }
}
function begin(job: Job) {
  for (const { name, amount } of data.needs(job))
    works.value.stock[name] = (works.value.stock[name] ?? 0) - amount
  Object.assign(job, { begun: true, share: 0 })
}
function pause() {
  works.value.state = 'paused'
  say('Production is paused.')
}
function resume() {
  const job = front.value
  if (!job) return
  const missing = shortage(job)
  if (missing) return say(`${job.card.name} can't start. ${missing}`, true)
  if (!job.begun) begin(job)
  works.value.state = 'running'
  say(`${job.card.name} is in production.`)
}
function abort() {
  asking.value = false
  works.value.state = 'aborting'
  say('Production is being aborted.')
}
function move(index: number, by: 1 | -1) {
  const { jobs } = works.value
  const other = jobs[index + by]
  const [job] = jobs.splice(index, 1)
  if (!job || !other) return
  jobs.splice(index + by, 0, job)
  say(`${job.card.name} now comes ${by > 0 ? 'after' : 'before'} ${other.card.name}.`)
}
function edit(job: Job) {
  editing.value = job.id
  Object.assign(draft, { quantity: String(job.quantity), workers: String(job.workers) })
  say('')
}
function refusal(quantity: number, workers: number, own = 0) {
  if (!Number.isInteger(quantity) || quantity < 1) return 'Enter a quantity.'
  if (quantity > data.largest) return `A project holds up to ${data.largest} units.`
  if (!Number.isInteger(workers) || workers < 1) return 'A project needs at least one worker.'
  return workers > free.value + own ? `Only ${free.value + own} workers are free.` : ''
}
function save(job: Job) {
  const [quantity, workers] = [Number(draft.quantity), Number(draft.workers)]
  const no = refusal(quantity, workers, job.begun ? job.workers : 0)
  if (no) return say(no, true)
  Object.assign(job, { quantity, workers })
  editing.value = ''
  say(`${job.card.name} is changed.`)
}
function remove(job: Job) {
  works.value.jobs = works.value.jobs.filter((other) => other !== job)
  if (!works.value.jobs.length) works.value.state = 'idle'
  say(`${job.card.name} left the queue.`)
}
function add() {
  const next = planned.value
  if (!next) return say('Choose a datacard, a quantity and workers.', true)
  const no = refusal(next.quantity, next.workers)
  if (no) return say(no, true)
  if (next.quantity > next.card.left)
    return say(`This datacard allows ${next.card.left} more.`, true)
  works.value.jobs.push({ ...next, id: `new-${++added}`, share: 0, begun: false })
  Object.assign(fresh, { card: '', quantity: '' })
  if (works.value.state !== 'idle') return say(`${next.card.name} waits at the end of the queue.`)
  works.value.state = 'halted'
  resume()
}
const amount = (value: number) => value.toLocaleString('en-US')
</script>

<template>
  <div class="production-page">
    <h1>Production</h1>
    <p>
      You are in
      <span class="prod-location">Aster Vale, Ember Quay, Lantern Works, Command Room</span>.
    </p>
    <p class="prod-answer" :class="{ warning: answer.warning }" role="status">{{ answer.text }}</p>
    <section class="prod-line" :class="works.state">
      <h2 class="prod-status">{{ status }}</h2>
      <p v-if="reason" class="prod-reason" :class="{ warning: front && shortage(front) }">
        {{ reason }}
      </p>
      <button v-if="works.state === 'running'" class="prod-turn" type="button" @click="pause">
        Pause production
      </button>
      <button v-if="loose" class="prod-turn" type="button" @click="resume">
        Resume production
      </button>
      <section v-if="front?.begun && works.state !== 'aborting'" class="prod-abort">
        <button class="prod-abort-press" type="button" :disabled="asking" @click="asking = true">
          Abort production
        </button>
        <div v-if="asking" class="prod-confirm">
          <p class="prod-question">
            About {{ returned }}% of the materials come back, if the facility has room for them.
            Aborting takes {{ data.span(elapsed + 360) }}.
          </p>
          <button class="prod-no" type="button" @click="asking = false">Keep building</button>
          <button class="prod-yes" type="button" @click="abort">Abort production</button>
        </div>
      </section>
    </section>
    <p>
      <span class="prod-count">{{ works.jobs.length }} of {{ data.limit }} projects</span>,
      <span class="prod-crew">{{ free }} workers free</span>
    </p>
    <ol class="prod-queue">
      <li
        v-for="(job, index) in works.jobs"
        :key="job.id"
        class="prod-project"
        :class="{ front: !index }"
        :data-id="job.id"
      >
        <img :src="illustration(job.card.art)" alt="" width="60" height="60" />
        <b class="prod-name">{{ job.card.name }}</b>,
        <span class="prod-quantity">{{ job.quantity }} units</span>,
        <span class="prod-workers">{{ job.workers }} workers</span>
        <p v-if="works.state === 'aborting' && !index">
          Ends <span class="prod-due">{{ data.date(elapsed + 360) }}</span> (<span
            class="prod-remaining"
            >in {{ data.span(elapsed + 360) }}</span
          >)
        </p>
        <p v-else>
          <span v-if="job.begun"><span class="prod-share">{{ job.share }}%</span> done. </span>
          <span v-if="Number.isFinite(due[index])"
            >Ends <span class="prod-due">{{ data.date(due[index] ?? 0, !index) }}</span
            ><span v-if="!index">
              (<span class="prod-remaining">in {{ data.span(due[index] ?? 0) }}</span>)</span
            >.
          </span>
          <span v-if="!job.begun"
            >Takes <span class="prod-takes">{{ data.span(data.takes(job)) }}</span>.</span
          >
        </p>
        <ul v-if="!job.begun">
          <li v-for="need in data.needs(job)" :key="need.name" class="prod-need">
            <span class="prod-need-name">{{ need.name }}</span>{{ ' '
            }}<span class="prod-need-amount">{{ amount(need.amount) }} kg</span>
          </li>
        </ul>
        <template v-if="index || loose">
          <button
            class="prod-earlier"
            type="button"
            :disabled="!index || (index === 1 && !loose)"
            @click="move(index, -1)"
          >
            Move up
          </button>
          <button
            class="prod-later"
            type="button"
            :disabled="index === works.jobs.length - 1"
            @click="move(index, 1)"
          >
            Move down
          </button>
        </template>
        <button
          v-if="works.state !== 'aborting' || index"
          class="prod-edit"
          type="button"
          @click="edit(job)"
        >
          {{ index || loose ? 'Edit' : 'Change workers' }}
        </button>
        <button v-if="index || loose" class="prod-delete" type="button" @click="remove(job)">
          Delete
        </button>
        <form v-if="editing === job.id" class="prod-form" @submit.prevent="save(job)">
          <label v-if="!job.begun" class="prod-field"
            ><span class="prod-field-name">Quantity</span>
            <input v-model="draft.quantity" type="number" min="1" :max="data.largest"
          /></label>
          <label class="prod-field"
            ><span class="prod-field-name">Workers</span>
            <input v-model="draft.workers" type="number" min="1" :max="data.crew"
          /></label>
          <button class="prod-save" type="submit">Save</button>
          <button class="prod-cancel" type="button" @click="editing = ''">Cancel</button>
        </form>
      </li>
    </ol>
    <table>
      <caption>
        Materials in the facility
      </caption>
      <tbody>
        <template v-for="(held, name) in works.stock" :key="name">
          <tr v-if="name !== works.hidden" class="prod-store">
            <th class="prod-store-name" scope="row">{{ name }}</th>
            <td class="prod-store-held">{{ amount(held) }} kg</td>
          </tr>
        </template>
      </tbody>
    </table>
    <p v-if="works.jobs.length >= data.limit" class="prod-full">
      The queue is full. It holds up to {{ data.limit }} projects.
    </p>
    <form v-else class="prod-add" @submit.prevent="add">
      <h2>Add a project</h2>
      <label class="prod-field"
        ><span class="prod-field-name">Datacard</span>
        <select v-model="fresh.card" @change="say('')">
          <option value="">Choose</option>
          <option v-for="option in cards" :key="option.id" :value="option.id">
            {{ option.name }}, {{ option.left }} left
          </option>
        </select></label
      >
      <label class="prod-field"
        ><span class="prod-field-name">Quantity</span>
        <input v-model="fresh.quantity" type="number" min="1" :max="data.largest"
      /></label>
      <label class="prod-field"
        ><span class="prod-field-name">Workers</span>
        <input v-model="fresh.workers" type="number" min="1" :max="data.crew"
      /></label>
      <div v-if="planned" class="prod-plan">
        Takes <span class="prod-takes">{{ data.span(data.takes(planned)) }}</span> and needs
        <ul>
          <li v-for="need in data.needs(planned)" :key="need.name" class="prod-need">
            <span class="prod-need-name">{{ need.name }}</span>{{ ' '
            }}<span class="prod-need-amount">{{ amount(need.amount) }} kg</span>
          </li>
        </ul>
      </div>
      <button class="prod-save" type="submit">Add to queue</button>
    </form>
    <p>
      <a class="prod-link" :href="previewLink('?entityType=RawMaterials')">Raw Materials</a>
    </p>
  </div>
</template>

<style>
.production-page {
  padding: 8px 16px 24px;
  background: #002444;
  color: #dce8f5;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.production-page .warning {
  color: #ffcd73;
}

.prod-project {
  margin-block-end: 10px;
  padding: 6px;
  background: #011d35;
  border: 1px solid #214660;
}

.prod-project.front {
  border-color: #6f9cbb;
}

.prod-need {
  display: inline;
  margin-inline-end: 12px;
}

.prod-field {
  margin-inline-end: 12px;
}
</style>
