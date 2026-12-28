<script setup lang="ts">
// The markup follows one saved page, which had one NPC in the party and nobody else around. The
// lists of others, their buttons and all messages of the page are guesses in the same pattern.
import { computed, onMounted, ref } from 'vue'
import { limit, orders, people, sections, type Person } from './party-data'

const props = defineProps<{ scenario: string | null }>()
const all = ref(people(props.scenario))
const tactic = ref<'spread' | 'focus'>('spread')
const answer = ref({ text: '', warning: false })
const dialog = ref('')
/** Sending a form reloads the real page, which clears the checks and the chosen order. */
const visit = ref(0)
const form = ref<HTMLFormElement>()
const page = ref<HTMLElement>()

const members = computed(() => all.value.filter((person) => person.party))
const left = computed(
  () => limit - members.value.reduce((total, person) => total + person.slots, 0),
)
const typeOf = (person: Person) => person.uid.split(':')[0] ?? ''
const others = computed(() => {
  const near = all.value.filter((person) => !person.party)
  const groups = Object.entries(sections).map(([type, name]) => ({
    name,
    list: near.filter((person) => typeOf(person) === type),
  }))
  const found = groups.filter(({ list }) => list.length)
  return found.length ? found : [{ name: 'NPCs', list: [] }]
})

const filters = computed(() => {
  const unique = (values: string[]) => Array.from(new Set(values)).filter(Boolean)
  return [
    { id: 'race', all: 'All races', words: unique(all.value.map((one) => one.race)) },
    { id: 'type', all: 'All types', words: unique(all.value.map((one) => one.job)) },
    { id: 'iff', all: 'All IFF', words: unique(all.value.map((one) => one.side)) },
    { id: 'owner', all: 'All owners', words: unique(all.value.map((one) => one.owner)) },
  ]
})
const query = ref('')
const hidden = (person: Person) => !person.name.toLowerCase().includes(query.value.toLowerCase())

const boxes = () =>
  Array.from(form.value?.querySelectorAll<HTMLInputElement>('.check_wrap input') ?? [])
function toggleAll() {
  const own = boxes().filter((box) => box.closest('.in_my_party'))
  const on = !own.every((box) => box.checked)
  for (const box of own) box.checked = on
}

function kick(person: Person) {
  person.party = false
}
function add(person: Person) {
  if (person.slots > left.value) {
    answer.value = { text: 'There are not enough slots left in your party.', warning: true }
    return
  }
  person.party = true
  all.value = [...all.value.filter((other) => other !== person), person]
}

function send() {
  const picked = boxes()
    .filter((box) => box.checked)
    .map((box) => box.value)
  const chosen = all.value.filter((person) => picked.includes(person.uid))
  const order = form.value?.querySelector('select')?.value ?? ''
  if (order === 'board' || order === 'bulk_room_movement') {
    dialog.value = order === 'board' ? 'Board Entity' : 'Move To Room'
    return
  }
  if (order.startsWith('tactics_')) tactic.value = order === 'tactics_focus' ? 'focus' : 'spread'
  else if (order === 'kick') for (const person of chosen) kick(person)
  else
    for (const person of chosen)
      if (person.gear)
        person.gear = order === 'fitout_drop_only' ? 'Partial Items Equipped' : 'All Items Equipped'
  answer.value = chosen.length
    ? {
        text: `Your order reached ${chosen.map((person) => person.name).join(', ')}.`,
        warning: false,
      }
    : { text: 'You have not selected anyone.', warning: true }
  visit.value++
}

// The page has one listener for all of these, so links and pictures have no handlers of their own.
onMounted(() =>
  page.value?.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return
    if (target.closest('.ui-toggle-checkboxes')) toggleAll()
    if (target.closest('.positionTacticSelector'))
      tactic.value = tactic.value === 'spread' ? 'focus' : 'spread'
    const uid = target.closest<HTMLElement>('[data-uid]')?.dataset.uid
    const person = all.value.find((one) => one.uid === uid)
    if (!person || !target.closest('.ui-ajax-call')) return
    if (target.closest('.check_wrap')) dialog.value = 'NPC Fitout: ' + person.name
    else if (person.party) kick(person)
    else add(person)
  }),
)

const squad = (person: Person) => `/squad/?m[]=${person.uid}`
const entry = (person: Person) => '?view=Inventory&id=' + encodeURIComponent(person.uid)
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="answer.text" class="flash-msg" :class="answer.warning ? 'flash-red' : 'flash-green'">
      {{ answer.text }}
    </div>
  </div>
  <div ref="page" class="cockpit_layout">
    <div class="cockpit_nav_row">
      <div class="cockpit_info_collapser" title="Hide/Show the side panel">
        <input type="button" value="◂" class="collapser_hide" />
      </div>
      <div id="cockpit_nav_bar" class="cockpit_nav_bar">
        <div class="expander hoveractivate">
          <div><input value="Travel ▼" type="button" /></div>
          <div class="tableheader expandhidden">
            <a href="?view=Room%20Travel" aria-label="Room Travel"
              ><input type="button" value="Room Travel"
            /></a>
            <a class="ui-auto-room-movement" data-dest-room="1" aria-label="Move to Cargo bay"
              ><input type="button" value="Move to Cargo bay"
            /></a>
            <a class="ui-auto-room-movement" data-dest-room="2" aria-label="Move to Chart room"
              ><input type="button" value="Move to Chart room"
            /></a>
            <a href="?view=Cockpit" aria-label="Ship Controls"
              ><input type="button" value="Ship Controls"
            /></a>
          </div>
        </div>
        <div>
          <a href="?view=Equipment" aria-label="Equipment"
            ><input type="button" value="Equipment"
          /></a>
        </div>
        <div>
          <a href="?view=Party" aria-label="Party"><input type="button" value="Party" /></a>
        </div>
        <div class="expander hoveractivate">
          <div><input value="Actions ▼" type="button" /></div>
          <div class="tableheader expandhidden">
            <div>
              <a href="?view=Repair" title="Repair entities." aria-label="Repair"
                ><input type="button" value="Repair"
              /></a>
            </div>
            <div>
              <a href="?view=Locks" title="Lock or unlock doors." aria-label="Locks"
                ><input type="button" value="Locks"
              /></a>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="cockpit_row">
      <div id="cockpit_info_area" class="cockpit_info_area sticky">
        <div id="itemsFitoutContainer" class="tableheader">
          <table class="fitout_info_container">
            <tbody>
              <tr>
                <th>Armour:</th>
                <td>4</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div id="cockpit_party_info" class="tableheader">1 + {{ members.length }}</div>
      </div>
      <div class="cockpit_main_data responsive">
        <form id="pv_form" ref="form" :key="visit" method="post" @submit.prevent="send">
          <div id="marshalArea">
            <div>
              <div class="box_filters">
                <span
                  v-for="filter in filters"
                  :key="filter.id"
                  class="checkbox_dropdown ui-checkbox-dropdown ui-box-filter"
                  :data-filter="filter.id"
                  :data-all-label="filter.all"
                >
                  <button type="button" class="ui-checkbox-dropdown-toggle">
                    {{ filter.all }}
                  </button>
                  <span class="checkbox_dropdown_panel hidden">
                    <span class="link small underlined ui-checkbox-dropdown-clear">Clear</span>
                    <label v-for="word in filter.words" :key="word" :title="word"
                      ><input type="checkbox" :value="word" /> {{ word }}</label
                    >
                  </span>
                </span>
                <input
                  v-model="query"
                  class="ui-box-filter"
                  data-filter="search"
                  type="text"
                  placeholder="Search..."
                  aria-label="Search"
                />
              </div>
              <input type="hidden" name="action" value="Party" />
              <template v-for="own in [true, false]" :key="String(own)">
                <div
                  v-for="section in own ? [{ name: '', list: members }] : others"
                  :id="own ? 'partybox' : undefined"
                  :key="section.name"
                  :class="{ 'partybox ui-filter-section': own }"
                >
                  <h2 v-if="own" class="fancy">
                    <span
                      class="link underlined ui-toggle-checkboxes"
                      data-target="div.in_my_party:visible"
                      title="Click to select all within your party"
                      >My Party: {{ members.length }} ({{ left }} Slot(s) Remaining)</span
                    >
                    <span class="subtitle"
                      ><span
                        class="positionTacticSelector clickable"
                        :data-tactic="tactic"
                        data-party-id="1"
                        :data-overlib-caption="tactic === 'spread' ? 'Spread Fire' : 'Focus Fire'"
                        data-overlib-text="Click to change combat tactics."
                        ><span class="ui-tactic-icon">{{ tactic }}</span></span
                      ></span
                    >
                  </h2>
                  <h2 v-else class="fancy">{{ section.name }}</h2>
                  <div v-if="section.list.length || own" class="centered_item_boxes">
                    <div
                      v-for="person in section.list"
                      v-show="!hidden(person)"
                      :key="person.uid"
                      class="item_box_wrap partyable_box searchable_box"
                      :class="{ in_my_party: person.party }"
                      :data-uid="person.uid"
                      :data-filter-iff="person.side"
                      :data-filter-owner="person.owner"
                    >
                      <div class="item_box">
                        <div class="image_wrap">
                          <a :href="entry(person)"
                            ><img
                              :src="person.picture"
                              class="blockImage"
                              width="50"
                              height="50"
                              :alt="person.name"
                              :title="person.name"
                          /></a>
                          <span>Slots: {{ person.slots }}</span><br />
                        </div>
                        <div class="desc_wrap">
                          <strong><a :href="entry(person)">{{ person.name }}</a></strong>
                          <br />
                          Owner: {{ person.owner }}<br />
                          <template v-if="person.race"
                            >Race: <a href="?view=Rules">{{ person.race }}</a><br
                          /></template>
                          <template v-if="person.job"
                            ><a href="?view=Rules">{{ person.job }}</a> Lvl {{ person.level }}<br
                          /></template>
                          <component :is="'hsi-bars3'"
                            ><component
                              :is="'coloured-status-bar3'"
                              v-for="bar in person.bars"
                              :key="bar.prefix"
                              :value="bar.now"
                              :value-max="bar.max"
                              :tooltip-prefix="bar.prefix"
                              ><div class="csb3-flexbar">
                                <div class="csb3-text-overlay" :title="bar.prefix">
                                  {{ bar.now }} / {{ bar.max }}
                                </div>
                              </div></component
                            ></component
                          >
                        </div>
                        <div class="check_wrap">
                          <a v-if="person.party || person.taken" :href="squad(person)"
                            ><img alt="Party Member" title="Party Member"
                          /></a>
                          <span v-if="person.gear" class="link ui-ajax-call" title="See NPC Fitout"
                            ><img :alt="person.gear" :title="person.gear"
                          /></span>
                          <input
                            v-if="person.yours"
                            type="checkbox"
                            name="entity[]"
                            :aria-label="person.name"
                            :value="person.uid"
                          />
                        </div>
                        <div class="action_wrap">
                          <a v-if="person.party" class="ui-ajax-call" aria-label="Kick from Party"
                            ><input
                              type="button"
                              value="Kick from Party"
                              title="Kicks this NPC from your party. The NPC will no longer follow you around."
                          /></a>
                          <a v-else-if="person.yours" class="ui-ajax-call" aria-label="Add to Party"
                            ><input type="button" value="Add to Party"
                          /></a>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div v-else style="padding: 10px">
                    Nobody else is at the same location as you.
                  </div>
                </div>
              </template>
              <h2 class="fancy">Actions</h2>
              <div class="tablecell sticky">
                With Selected:
                <select id="subaction" name="subaction">
                  <option
                    v-for="[value, words, note] in orders"
                    :key="value"
                    :value="value"
                    :title="note"
                  >
                    {{ words }}
                  </option>
                </select>
                <input type="submit" name="useaction" value="Process" />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
  <Teleport to="body">
    <div v-if="dialog" class="ui-dialog" role="dialog" :aria-label="dialog">
      <p>{{ dialog }}</p>
      <button type="button" @click="dialog = ''">Close</button>
    </div>
  </Teleport>
</template>

<style>
[class='cockpit_layout'] {
  padding: 8px 16px 24px;
  background: #002444;
  color: #dce8f5;
  font-size: 14px;
  overflow-wrap: anywhere;
}

[class='cockpit_layout'] a {
  color: #bcd8eb;
}

[class='cockpit_layout'] :is(.hidden, .expandhidden) {
  display: none;
}

.ui-dialog {
  position: fixed;
  z-index: 100;
  inset: 30% auto auto 50%;
  padding: 12px 18px;
  background: #002d46;
  color: #dce8f5;
  translate: -50% 0;
}
</style>
