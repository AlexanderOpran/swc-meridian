<script setup lang="ts">
// The markup follows one saved page. It had only equipped gear of one person, so the cards of
// loose gear, the gear of a companion and all of the page's answers are guesses in that pattern.
import { computed, onMounted, ref } from 'vue'
import {
  actions,
  cubic,
  duals,
  ids,
  kilograms,
  limits,
  places,
  sections,
  things,
  you,
  type Thing,
} from './equipment-data'
import GearRow from './GearRow.vue'

const props = defineProps<{ scenario: string | null }>()
const all = ref(things(props.scenario))
const hand = ref('')
const answer = ref({ text: '', warning: false })
const dialog = ref('')
/** The page loads anew after a form, so checks and the chosen action are gone. */
const visit = ref(0)
const page = ref<HTMLElement>()
const form = ref<HTMLFormElement>()

const held = computed(() => all.value.find((thing) => thing.id === hand.value))
const mine = computed(() => all.value.filter((thing) => thing.wearer === you))
const at = (code: number) => mine.value.find((thing) => thing.at === code)
const spots = computed(() => places.map((place) => ({ ...place, thing: at(place.code) })))
const equipped = computed(() => all.value.filter((thing) => thing.at))
const loose = (category: string) =>
  all.value.filter((thing) => !thing.at && thing.kind.category === category)
const sum = (list: Thing[], unit: 'kg' | 'm3') =>
  list.reduce((total, thing) => total + thing[unit], 0)
const unique = (values: string[]) => Array.from(new Set(values))
const filters = computed(() => [
  {
    id: 'category',
    all: 'All categories',
    words: unique(all.value.map((thing) => thing.kind.category)).map((word) => ({
      word,
      value: word,
    })),
  },
  {
    id: 'type',
    all: 'All types',
    words: unique(all.value.map((thing) => thing.kind.type)).map((word) => ({
      word,
      value: '12:' + word,
    })),
  },
  {
    id: 'owner',
    all: 'All owners',
    words: unique([you, ...all.value.map((thing) => thing.owner)]).map((word) => ({
      word,
      value: ids[word] ?? '',
    })),
  },
])
const bars = computed(() =>
  [
    { label: 'Weight:', value: sum(mine.value, 'kg'), max: limits.kg, unit: kilograms, scale: 1e3 },
    { label: 'Volume:', value: sum(mine.value, 'm3'), max: limits.m3, unit: cubic, scale: 1 },
  ].map(({ label, value, max, unit, scale }) => ({
    label,
    value: value / scale,
    max: max / scale,
    text: `${unit(value)} / ${unit(max)}`,
  })),
)
const sheet = (code: number) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#04141f" d="M0 0h100v100H0z"/><g fill="none" stroke="#58b8cc" stroke-width="2"><circle cx="50" cy="50" r="${22 + (Math.log2(code) % 4) * 4}"/><path d="M50 12v76M12 50h76"/></g></svg>`,
  )
const spot = ({ left, top }: { left: number; top: number }) => ({
  top: top + 'px',
  left: left + 'px',
})
const empty = (name: string) =>
  `${name} - Empty (Select an item and click here to equip to this slot)`
const reason = 'Main weapon is not dual wielded'

function pick(id = '') {
  hand.value = hand.value === id ? '' : id
  answer.value = { text: '', warning: false }
}
/** Whether the game answers a move with words is not known. One case does without. */
function say(text: string, warning = false) {
  if (props.scenario === 'quiet') return
  answer.value = { text, warning }
}
function equip(code: number) {
  const thing = held.value
  if (!thing?.kind.fits.includes(code)) return
  const rest = mine.value.filter((other) => other.id !== thing.id)
  hand.value = ''
  if (sum([...rest, thing], 'kg') > limits.kg)
    return say(`You cannot carry ${thing.name}. It is too heavy.`, true)
  thing.at = code
  thing.wearer = you
  say(`${thing.name} has been equipped.`)
}
function drop() {
  if (!held.value) return
  held.value.at = 0
  held.value.wearer = ''
  say(`${held.value.name} has been dropped.`)
  hand.value = ''
}

const boxes = () =>
  Array.from(form.value?.querySelectorAll<HTMLInputElement>('.check_wrap input') ?? [])
/** The page itself only counts what it can see. */
function toggleAll(heading: HTMLElement) {
  const section = heading.closest('.ui-filter-section')
  const own = boxes().filter((box) => section?.contains(box) && box.offsetParent)
  const on = !own.every((box) => box.checked)
  for (const box of own) box.checked = on
}
function send() {
  const picked = boxes()
    .filter((box) => box.checked)
    .map((box) => box.value)
  const chosen = all.value.filter((thing) => picked.includes(thing.id))
  const value = form.value?.querySelector('select')?.value
  const [, words, , window] = actions.find(([name]) => name === value) ?? []
  if (window) {
    dialog.value = window
    return
  }
  for (const thing of chosen) {
    if (value === 'drop_items') thing.at = 0
    if (value === 'equip_items' && !thing.at)
      thing.at = thing.kind.fits.find((code) => !at(code)) ?? 0
    thing.wearer = thing.at ? thing.wearer || you : ''
  }
  say(chosen.length ? `${words}: ${chosen.length} done.` : 'You have not selected any items.')
  if (!chosen.length) answer.value.warning = true
  hand.value = ''
  visit.value++
}

// The game listens in one place too, so a press on a picture reaches the box around it.
onMounted(() =>
  page.value?.addEventListener('click', (event) => {
    const { target } = event
    if (!(target instanceof Element)) return
    const near = (selector: string) => target.closest<HTMLElement>(selector)
    const thing = near('.drag_item')
    const slot = near('.drop_slot')
    const heading = near('.ui-toggle-checkboxes')
    if (thing) pick(thing.dataset.entityid)
    else if (slot) equip(Number(slot.dataset.slot))
    else if (heading) toggleAll(heading)
    else if (near('#drop_ground')) drop()
    else if (near('.expand')) near('.item_box')?.classList.toggle('expanded')
    else if (near('.drop_container_fitout a')) {
      event.preventDefault()
      dialog.value = 'Contents'
    }
  }),
)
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
          </div>
        </div>
      </div>
    </div>
    <div class="cockpit_row">
      <div id="cockpit_info_area" class="cockpit_info_area sticky">
        <div id="itemsFitoutContainer" class="tableheader">
          <div>
            <div class="fitout_container">
              <div class="fitout_background"></div>
              <template v-for="{ thing, ...place } in spots" :key="place.code">
                <div v-if="thing" class="item_slot_container" :style="spot(place)">
                  <img
                    :id="'item_' + thing.id"
                    :src="thing.kind.art"
                    :title="place.name + ' - ' + thing.kind.type"
                    :alt="place.name + ' - ' + thing.kind.type"
                    class="drag_equipped_item drag_item slot item_slot"
                    :class="{ drop_container: thing.holds }"
                    :data-equipto="ids[you]"
                    :data-entityid="thing.id"
                    data-entitytype="12"
                    :data-slot="place.code"
                    :data-equipped="place.code"
                    :data-slots="thing.kind.fits.join(' ')"
                    :style="hand === thing.id ? 'outline: 1px solid #ffc864' : ''"
                  />
                </div>
                <template v-else-if="duals.includes(place.code)">
                  <img
                    alt=""
                    class="item_lock item_slot"
                    :src="sheet(1)"
                    :title="reason"
                    :style="spot(place)"
                  />
                  <img
                    alt=""
                    class="slot empty_slot"
                    :src="sheet(place.code)"
                    :style="spot(place)"
                  />
                  <img alt="" class="slot slot_frame" :style="spot(place)" />
                  <div
                    :id="'open_slot_' + place.code"
                    class="slot item_slot"
                    :style="spot(place)"
                    :title="`${place.name} - Locked (${reason})`"
                  ></div>
                </template>
                <template v-else>
                  <img
                    alt=""
                    class="drop_slot slot slot_frame"
                    :style="spot(place)"
                    :data-slot="place.code"
                  />
                  <img
                    alt=""
                    class="drop_slot slot empty_slot"
                    :src="sheet(place.code)"
                    :style="spot(place)"
                    :data-slot="place.code"
                  />
                  <div
                    :id="'open_slot_' + place.code"
                    class="drop_slot slot item_slot"
                    :style="spot(place)"
                    :title="empty(place.name)"
                    :data-slot="place.code"
                  ></div>
                </template>
              </template>
            </div>
            <table class="fitout_info_container">
              <tbody>
                <tr v-for="bar in bars" :key="bar.label">
                  <th align="left">{{ bar.label }}</th>
                  <td align="left">
                    <component
                      :is="'coloured-status-bar3'"
                      :title="bar.text"
                      :tooltip="bar.text"
                      :value="bar.value"
                      :value-max="bar.max"
                      inverted="1"
                      ><div class="csb3-flexbar">
                        <div class="csb3-text-overlay" :title="bar.text">{{ bar.text }}</div>
                      </div></component
                    >
                  </td>
                </tr>
                <tr>
                  <th align="left">Armour:</th>
                  <td align="left">{{ at(4) ? 6 : 0 }}</td>
                </tr>
              </tbody>
            </table>
            <div class="drop_container_fitout">
              <div id="drop_container_button" :class="{ hidden: !held?.holds }">
                <div class="centred_button">
                  <a id="drop_container_button_link" href="#" aria-label="View Contents"
                    ><input type="button" value="View Contents"
                  /></a>
                </div>
              </div>
              <div id="drop_interact_button" class="hidden">
                <div class="centred_button">
                  <a id="drop_interact_button_link" href="#" aria-label="Interact"
                    ><input type="button" value="Interact"
                  /></a>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id="cockpit_party_info" class="tableheader">
          <img title="Party Size" alt="Party Size" /> 1 + 1
        </div>
        <div id="subviews" class="cockpit_subviews tableheader">
          <div
            id="drop_ground"
            class="drop_ground tableheader"
            title="Select and drop items into this box to drop them onto the ground."
          >
            <strong>Drop Item To Floor</strong>
          </div>
        </div>
      </div>
      <div class="cockpit_main_data responsive">
        <form id="pv_form" ref="form" :key="visit" method="post" @submit.prevent="send">
          <div id="marshalArea">
            <div>
              <h2 class="fancy">
                <span>Equipment</span>
                <span class="subtitle">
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
                      <label v-for="{ word, value } in filter.words" :key="value" :title="word"
                        ><input type="checkbox" :value="value" /> {{ word }}</label
                      >
                    </span>
                  </span>
                  <input
                    class="ui-box-filter"
                    data-filter="search"
                    type="text"
                    placeholder="Search..."
                    aria-label="Search"
                  />
                </span>
              </h2>
              <p>
                To equip or move an item, select its image and then select the slot you want to move
                it to.
              </p>
              <div
                id="equippedItems"
                class="section ui-filter-section"
                data-section="equippedItems"
                :style="equipped.length ? '' : 'display: none'"
              >
                <h2 class="fancy">
                  <span
                    class="link ui-toggle-checkboxes underlined"
                    data-target="div#equippedItems:visible"
                    >Equipped Items</span
                  >
                  <span class="subtitle link small button_hide_equipped ui-text-swap">Hide</span>
                </h2>
                <div class="all_equipped_items centered_item_boxes">
                  <GearRow
                    v-for="thing in equipped"
                    :key="thing.id"
                    :thing="thing"
                    :held="hand === thing.id"
                  />
                </div>
              </div>
              <div
                v-for="section in sections"
                :key="section"
                class="section ui-filter-section"
                :style="loose(section).length ? '' : 'display: none'"
              >
                <h2 class="fancy">
                  <span
                    class="link ui-toggle-checkboxes underlined"
                    :data-target="`div.filter_${section}:visible`"
                    title="Click to select all items of this type"
                    >{{ section }}</span
                  >
                  <span
                    class="subtitle link small button_hide_section ui-text-swap"
                    :data-section="section"
                    >Hide</span
                  >
                </h2>
                <div :id="'items_' + section">
                  <div class="centered_item_boxes">
                    <GearRow
                      v-for="thing in loose(section)"
                      :key="thing.id"
                      :thing="thing"
                      :held="hand === thing.id"
                    />
                  </div>
                </div>
              </div>
              <h2 class="fancy">Actions</h2>
              <div class="tablecell sticky">
                With selected:
                <select id="subaction" name="subaction" aria-label="With selected">
                  <option
                    v-for="[value, words, note, window] in actions"
                    :key="value"
                    :value="value"
                    :title="note"
                    :data-dialog="window"
                  >
                    {{ words.replaceAll(' ', '\u00a0') }}
                  </option>
                </select>
                <input type="submit" name="useaction" value="Process" />
              </div>
              <input type="hidden" name="viewpoint" :value="ids[you]" />
              <input type="hidden" name="action" value="Equipment" />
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

[class='cockpit_layout'] :is(.hidden, .expandhidden),
[class*='item_box']:not(.expanded) > [class='expand_wrap'] {
  display: none;
}

[class='fitout_container'] {
  position: relative;
  width: 225px;
  height: 305px;
}

[class='fitout_container'] > :is(img, .slot, [class='item_slot_container']),
[class='item_slot_container'] > img {
  position: absolute;
  width: 50px;
  height: 50px;
}

[class='fitout_container'] [class*='item_slot'] {
  z-index: 4;
  cursor: pointer;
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
