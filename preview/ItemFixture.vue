<script setup lang="ts">
import { computed, nextTick, ref, type Directive } from 'vue'
import { defaults } from '../src/settings/model'
import { items, places, type Item } from './item-data'
import EquipmentFixture from './EquipmentFixture.vue'
import PreviewLinks from './PreviewLinks.vue'
import { fixtureScreens } from './screens'
import { holdings } from './screens/holdings-data'
import { previewLink, previewTheme } from './theme'

const params = new URLSearchParams(location.search)
const category = params.get('entityType')
const screen =
  params.get('view') ?? (category === 'RawMaterials' ? 'Raw Materials' : category) ?? 'Items'
const scenario = params.get('case')
// native-items.html contains a body that no adapter knows. native-screens.html contains every known
// one.
const unknown = location.pathname.endsWith('/native-items.html')
const native = unknown || location.pathname.endsWith('/native-screens.html')
const view = unknown ? undefined : fixtureScreens[screen]
const destinations = ['News', 'Members', 'Rules', 'Community', 'Chat', 'Settings']
const placeholder =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#8ea3b3"/></svg>',
  )
// Titles as in the game. `lit` holds the indicators with something new.
const lit = new Map<string, string>(scenario === 'news' ? [['Messages', '2 New Messages']] : [])
const lamps = [
  { view: 'Sim News', words: 'Sim News' },
  { view: 'GNS', words: 'GNS Posts' },
  { view: 'Messages', words: 'Messages' },
  { view: 'Events', words: 'General Events' },
  { view: 'Inventory Events', words: 'Inventory Events' },
  { view: 'Combat Events', words: 'Combat Events' },
  { view: 'Journal', words: 'Journal Events' },
].map(({ view, words }) => ({ view, note: lit.get(view) ?? 'No New ' + words }))
const categories = [
  'Ships',
  'Vehicles',
  'Stations',
  'Cities',
  'Facilities',
  'Planets',
  'Items',
  'NPCs',
  'Droids',
  'Creatures',
  'Raw Materials',
]
const outside = ['Ground Travel', 'Scanner'].includes(screen)
const controls = [
  {
    section: 'Control',
    links: [
      // On the ground the game says “Ground Travel” and has no cockpit link.
      outside ? 'Ground Travel' : 'Room Travel',
      'Equipment',
      'Party',
      ...(outside ? [] : [{ view: 'Cockpit', words: 'Ship Controls' }]),
    ].map((link) => (typeof link === 'string' ? { view: link, words: link } : link)),
  },
  {
    section: 'Manage',
    links: [
      'Character',
      'Faction',
      'Achievements',
      ...(screen === 'Production' ? [screen] : []),
    ].map((view) => ({ view, words: view })),
  },
]
// The game shows these menu names as pictures. One menu is open at a time.
const swapper = {
  community: 'Community Menu',
  members: 'Members Menu',
  technical: 'Technical Menu',
  contacts: 'Contacts & Credits Menu',
}
const opened = ref<keyof typeof swapper>('members')
const factionGear = ref(false)
// The game puts click handlers on plain text and pictures. A directive does the same here and
// avoids button elements that the game doesn't have.
const presses = new WeakMap<Element, (event: MouseEvent) => void>()
const vPress: Directive<HTMLElement, (event: MouseEvent) => void> = {
  mounted(el, { value }) {
    presses.set(el, value)
    el.addEventListener('click', (event) => presses.get(el)?.(event))
  },
  updated(el, { value }) {
    presses.set(el, value)
  },
}
// The game repeats its controls above and below the list.
const sections = ['header', 'above', 'listing', 'below', 'actions', 'footer'] as const
const data = ref(scenario === 'empty' ? [] : items())
const selected = ref<string[]>([])
const filter = ref('all')
const sought = ref('all')
const narrowing = ref(false)
const panel = ref('')
const action = ref('')
const drafts = ref<Record<string, string>>({})
const receipt = ref('')
const editor = ref<{ id: string; line: Line; text: string } | null>(null)

type Line = 'name' | 'info' | 'quartermaster'

/** The game numbers the sort columns in the order in which they were pressed. */
const columns = [
  { key: 'id', words: 'ID' },
  { key: 'name', words: 'NAME' },
  { key: 'type', words: 'TYPE' },
  { key: 'quartermaster', words: 'QUARTERMASTER' },
] as const
const order = ref<string[]>([])
const downward = ref<string[]>([])
const sorting = ref<{ order: string[]; downward: string[] }>({ order: [], downward: [] })

const rows = computed(() => {
  const result = data.value.filter((item) => {
    if (filter.value === 'ready') return item.condition === 'Ready'
    if (filter.value === 'warning') return item.condition !== 'Ready'
    return true
  })
  const keys = columns.filter(({ key }) => sorting.value.order.includes(key))
  keys.sort((a, b) => sorting.value.order.indexOf(a.key) - sorting.value.order.indexOf(b.key))
  return result.sort((a, b) => {
    for (const { key } of keys) {
      const way = a[key].localeCompare(b[key])
      if (way) return sorting.value.downward.includes(key) ? -way : way
    }
    return 0
  })
})
const hiddenSelection = computed(
  () => selected.value.filter((id) => !rows.value.some((item) => item.id === id)).length,
)
const related = data.value.filter((item) => [item.id, item.type, item.location].includes(screen))

function fixtureLink(path: string) {
  return !native && previewTheme !== defaults.theme ? previewLink(path) : path
}

function inventoryLink(name: string) {
  return fixtureLink('?entityType=' + name.replaceAll(' ', ''))
}

function inventorySprite(name: string) {
  if (name === 'Raw Materials') return 'rawmatIcon'
  if (name === 'NPCs') return 'npcIcon'
  return name.toLowerCase() + 'Icon'
}

function count(name: string) {
  if (name === 'Items') return data.value.length
  return name === 'Ships' ? 24 : holdings(name.replaceAll(' ', ''), scenario).list.length
}

function toggle(name: string) {
  panel.value = panel.value === name ? '' : name
}

/** The game centers its panels in the window. */
const placed = (name: string, width: number) => ({
  position: 'absolute' as const,
  zIndex: 102,
  top: '40px',
  left: `max(12px, calc(50% - ${width / 2}px))`,
  width: width + 'px',
  display: panel.value === name ? 'block' : 'none',
})

function press(key: string) {
  if (order.value.includes(key)) order.value = order.value.filter((one) => one !== key)
  else order.value.push(key)
}

function sort() {
  sorting.value = { order: [...order.value], downward: [...downward.value] }
  panel.value = ''
}

function applyFilter(wanted: string) {
  filter.value = wanted
  sought.value = wanted
  narrowing.value = wanted !== 'all'
  panel.value = ''
}

function check(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  selected.value = event.target.value === 'ALL' ? data.value.map(({ id }) => id) : []
}

/** Each action sets one line of every checked item. An empty value clears the line. */
const acts: Readonly<Record<string, { line: Line; label: string; id: string }>> = {
  1: { line: 'quartermaster', label: 'Name', id: 'autocomplete_ap1' },
  2: { line: 'name', label: 'New Name', id: 'strNewName' },
  24: { line: 'info', label: 'Infotext', id: 'infotext' },
}
const act = computed(() => acts[action.value])

function process() {
  const text = (drafts.value[action.value] ?? '').trim()
  if (!act.value || !selected.value.length || (act.value.line === 'name' && !text)) return
  for (const item of data.value) if (selected.value.includes(item.id)) item[act.value.line] = text
  receipt.value = 'Updated ' + selected.value.length + ' selected'
}

async function edit(item: Item, line: Line, event: Event) {
  if (event.target instanceof HTMLInputElement || editor.value) return
  editor.value = { id: item.id, line, text: item[line] }
  await nextTick()
  document.querySelector<HTMLInputElement>('.textInlineEdit input')?.select()
}

function finish(item: Item, save: boolean) {
  const now = editor.value
  if (!now) return
  const text = now.text.trim()
  if (save && !(now.line === 'name' && !text)) item[now.line] = text
  editor.value = null
}

const editing = (item: Item, line: Line) =>
  editor.value?.id === item.id && editor.value.line === line
const togglers = [
  ['Sorting', 'divSort'],
  ['Filtering', 'divFilter'],
  ['Export', 'divExport'],
] as const
const looks = ['Text', 'Graphic', 'Tree', 'Summary']
const level = (item: Item) => (item.condition === 'Low charge' ? '18%' : '92%')
const charge = (item: Item) => `Charge: ${level(item).replace('%', '')} / 100`
const lines = [
  { line: 'info', words: 'Info', none: '...' },
  { line: 'quartermaster', words: 'Quartermaster', none: 'None' },
] as const

function update() {
  const first = rows.value[0]
  if (!first) return
  const alert = ['Survey scanner', 'Power cell'].includes(first.type) ? 'Low charge' : 'Service due'
  first.condition = first.condition === 'Ready' ? alert : 'Ready'
  receipt.value = first.name + ' · ' + first.condition
}
</script>

<template>
  <div class="swc-grid swc-content">
    <div class="swc_header header_spacer_minwidth" role="banner">
      <div class="header_topmenu" role="navigation" aria-label="Game">
        <ul>
          <li v-for="name in destinations" :key="name">
            <a :href="fixtureLink('?view=' + name)" :title="'Go to: ' + name">{{ name }}</a>
          </li>
        </ul>
      </div>
      <div class="header_header">
        <div id="swcads"></div>
        <div id="headerleft"></div>
        <div id="headerright"></div>
      </div>
      <div class="header_alertcontainer">
        <div class="header_alertbarcounter">
          <div id="counter">
            <span>1204 active members</span><br />
            <a :href="fixtureLink('?view=Members')">87 are Online</a>
          </div>
          <div id="clock">
            <div>
              <p class="header_clock1">Year</p>
              <p id="clockyear" class="header_clock2">28</p>
            </div>
            <div>
              <p class="header_clock1">Day</p>
              <p id="clockday" class="header_clock2">32</p>
            </div>
            <div>
              <p class="header_clock1">Time</p>
              <p class="header_clock2">
                <span id="clockhour">12</span>:<span id="clockminute">46</span>:<span
                  id="clocksecond"
                  >05</span
                >
              </p>
            </div>
          </div>
        </div>
        <div class="header_alertbarlogout">
          <div id="alertbarhandle">Aster Vale</div>
          <a :href="fixtureLink('?view=Log%20out')"
            ><img :src="placeholder" alt="Logout" title="Logout"
          /></a>
        </div>
        <div class="header_alertbarevents">
          <div>
            <div class="notifiers notifiers-colored">
              <div v-for="lamp in lamps" :key="lamp.view" class="notifier">
                <a :href="fixtureLink('?view=' + encodeURIComponent(lamp.view))"
                  ><div class="bg"></div>
                  <img :src="placeholder" :alt="lamp.note" :title="lamp.note"
                /></a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="swc-content-left" role="main">
      <div v-if="screen === 'Items'" class="inventory">
        <form id="sort" name="sort" @submit.prevent="sort">
          <div id="divSort" class="ui-draggable border2 background" :style="placed('divSort', 250)">
            <div class="ui-drag-handle border1 background" style="text-align: center">
              <h2 style="margin: 4px">Sort By</h2>
            </div>
            <table width="100%">
              <tbody>
                <tr class="tableHeader">
                  <th>Order</th>
                  <th><abbr title="Descending">Desc.</abbr></th>
                  <th style="width: 75%"></th>
                </tr>
                <tr v-for="{ key, words } in columns" :key="key" class="border1 background">
                  <td>
                    <input
                      class="inventory-sort-order"
                      type="text"
                      size="1"
                      readonly
                      :aria-label="'Order of ' + words"
                      :value="order.indexOf(key) + 1 || ''"
                      @click="press(key)"
                    />
                  </td>
                  <td align="center">
                    <input
                      v-model="downward"
                      type="checkbox"
                      :value="key"
                      :aria-label="words + ' descending'"
                    />
                  </td>
                  <td>{{ words }}</td>
                </tr>
              </tbody>
            </table>
            <component :is="'center'">
              <input type="submit" value="OK" class="chunky_button" />
              <input
                type="button"
                value="Cancel"
                class="chunky_button ui-toggler"
                data-target="#divSort"
                @click="toggle('divSort')"
              />
            </component>
          </div>
        </form>
        <form id="filter-form" name="filter" @submit.prevent>
          <div
            id="divFilter"
            class="ui-draggable tableheader shadow"
            :style="placed('divFilter', 500)"
          >
            <div class="ui-drag-handle border1 background" style="text-align: center">
              <h2 style="margin: 4px">Filter</h2>
            </div>
            <div class="background2" style="padding: 5px">
              <a v-press="() => (narrowing = true)" class="ui-add-filter">Add Filter</a>
            </div>
            <div id="filters" style="height: 120px; overflow: auto">
              <label v-if="narrowing"
                >Status
                <select v-model="sought">
                  <option value="all">All items</option>
                  <option value="ready">Ready</option>
                  <option value="warning">Needs attention</option>
                </select>
              </label>
            </div>
            <component :is="'center'">
              <input
                id="filter-submit"
                type="button"
                value="Filter"
                class="chunky_button"
                @click="applyFilter(sought)"
              />
              <input
                id="filter-clear"
                type="button"
                value="Clear Filter"
                class="chunky_button"
                @click="applyFilter('all')"
              />
              <input
                type="button"
                value="Cancel"
                class="chunky_button ui-toggler"
                data-target="#divFilter"
                @click="toggle('divFilter')"
              />
            </component>
          </div>
        </form>
        <form id="export" name="export" class="js-download-dialog" @submit.prevent="panel = ''">
          <div id="divExport" class="ui-draggable tableheader" :style="placed('divExport', 350)">
            <div class="ui-drag-handle border1 background" style="text-align: center">
              <h2 style="margin: 4px">Export</h2>
            </div>
            <div style="height: 60px; overflow: auto">
              <span
                >Format:
                <label><input type="radio" name="format" value="XML" checked /> XML</label>
                <label><input type="radio" name="format" value="CSV" /> CSV</label>
              </span>
            </div>
            <div style="text-align: center">
              <input
                type="button"
                value="Cancel"
                class="chunky_button ui-toggler"
                data-target="#divExport"
                @click="toggle('divExport')"
              />
            </div>
          </div>
        </form>
        <form id="inventory-form" name="inventory" @submit.prevent>
          <template v-for="section in sections" :key="section">
            <div v-if="section === 'header' || section === 'footer'" class="inventory_header">
              <div class="inventory_options">
                <img
                  v-for="[title, target] in togglers"
                  :key="target"
                  v-press="() => toggle(target)"
                  :src="placeholder"
                  width="40"
                  height="40"
                  :alt="title"
                  :title="title"
                  class="ui-toggler"
                  :data-target="'#' + target"
                  data-centertarget="true"
                />
                <a :href="'/members/inventory2/tags/index.php?eType=1'"
                  ><img
                    :src="placeholder"
                    width="40"
                    height="40"
                    alt="Manage Tags"
                    title="Manage Tags"
                /></a>
              </div>
              <div class="inventory_view_options">
                <a v-for="look in looks" :key="look" :href="fixtureLink('?look=' + look)"
                  ><img
                    :src="placeholder"
                    width="40"
                    height="40"
                    :alt="look"
                    :title="look"
                    :class="{ border3: look === 'Graphic' }"
                /></a>
              </div>
              <div class="inventory_middle">
                <span class="not-breakable">
                  <span class="active"
                    ><a :href="fixtureLink('?mode=owned')">[My Owned Items]</a></span
                  >
                  <a :href="fixtureLink('?mode=assigned')">[My Assigned Items]</a>
                  <a :href="fixtureLink('?mode=carried')">[My Carried Items]</a>
                </span>
                <br />
                <span class="active">[ {{ rows.length ? 1 : 0 }} - {{ rows.length }} ]</span>
              </div>
            </div>

            <div v-else-if="section === 'above' || section === 'below'" class="inventory_select">
              <div class="select_dropdown_area">
                <b>Select:</b>
                <select size="1" class="tagSelection" aria-label="Select" @change="check">
                  <option value="NONE">None</option>
                  <option value="ALL">All Items</option>
                </select>
              </div>
              <div class="bookmark_area">
                <a :href="fixtureLink('?bookmark=1')" title="Bookmark Current Inventory View Link"
                  ><img :src="placeholder" width="16" height="16" alt="#"
                /></a>
              </div>
            </div>

            <template v-else-if="section === 'listing'">
              <div id="divSelectMsg" class="tableheader hidden"></div>
              <div
                id="inventory-page-selected"
                class="tableheader"
                :class="{ hidden: !hiddenSelection }"
              >
                This filter hides {{ hiddenSelection }} selected
                {{ hiddenSelection === 1 ? 'item' : 'items' }}.
              </div>
              <div id="inventory-page-selected-too-big" class="tableheader hidden">
                Selection limit reached
              </div>
              <div id="inventory-all-selected" class="tableheader hidden">All items selected</div>
              <table id="listing" class="inventory_list_table" aria-label="Owned items">
                <tbody>
                  <tr class="header">
                    <td role="columnheader">Select</td>
                    <td role="columnheader">Type</td>
                    <td role="columnheader">Assign To</td>
                    <td role="columnheader">Location</td>
                    <td v-if="scenario !== 'missing'" role="columnheader">Status</td>
                    <td aria-label="Details"></td>
                    <td role="columnheader">Options</td>
                  </tr>
                </tbody>
                <tbody v-for="(item, index) in rows" :key="item.id">
                  <tr
                    class="inventory_entity_row"
                    :class="index % 2 ? 'even' : 'odd'"
                    v-bind="{
                      'data-id': item.id,
                      'data-name': item.name,
                      'data-typename': item.type,
                    }"
                  >
                    <td>
                      <input
                        v-model="selected"
                        class="id-selector parental_checkbox"
                        type="checkbox"
                        name="items"
                        :value="item.id"
                        :aria-label="'Select ' + item.name"
                        :title="'Select ' + item.name"
                      />
                    </td>
                    <td class="inventory_image">
                      <a :href="item.art" rel="lightbox" :title="item.type + ' ' + item.name"
                        ><img
                          class="blockImage"
                          :src="item.art"
                          :alt="item.type + ' ' + item.name"
                          width="100"
                          height="100"
                          loading="lazy"
                      /></a>
                    </td>
                    <td valign="top">
                      ID# <a :href="fixtureLink('?view=' + item.id)">{{ item.id }}</a><br />
                      <strong
                        ><span :id="'name_' + item.id"
                          ><span
                            v-press="(event) => edit(item, 'name', event)"
                            class="textInlineEdit"
                            ><template v-if="editor && editing(item, 'name')"
                              ><input
                                v-model="editor.text"
                                type="text"
                                aria-label="Item name"
                                size="24"
                                maxlength="50"
                                @keydown.enter.prevent="finish(item, true)"
                                @keydown.esc.prevent="finish(item, false)" /></template
                            ><template v-else>{{ item.name }}</template></span
                          ></span
                        ></strong
                      >
                      <template v-for="{ line, words, none } in lines" :key="line"
                        ><br />{{ words }}:
                        <span v-press="(event) => edit(item, line, event)" class="textInlineEdit"
                          ><template v-if="editor && editing(item, line)"
                            ><input
                              v-model="editor.text"
                              type="text"
                              :aria-label="words"
                              size="24"
                              maxlength="64"
                              @keydown.enter.prevent="finish(item, true)"
                              @keydown.esc.prevent="finish(item, false)" /></template
                          ><template v-else>{{ item[line] || none }}</template></span
                        ></template
                      >
                    </td>
                    <td valign="top" class="inventory_location">
                      <template v-for="place in [places[item.location]]" :key="place?.at"
                        ><template v-if="place"
                          ><template v-if="place.carrier"
                            >Carried by: <em>{{ item.location }}</em><br /></template
                          ><template v-if="place.inside"
                            >{{ place.inside.words }}: {{ place.inside.type }}
                            <em>{{ place.inside.name ?? item.location }}</em> (<a
                              :href="fixtureLink('?view=' + place.inside.id)"
                              >#{{ place.inside.id }}</a
                            >)<br /></template
                          >Room: {{ item.room }}<br />Sector:
                          <a :href="fixtureLink('?view=' + encodeURIComponent(place.sector))">{{
                            place.sector
                          }}</a><br />
                          System:
                          <a :href="fixtureLink('?view=' + encodeURIComponent(place.system))">{{
                            place.system
                          }}</a>
                          ({{ place.at }})<template v-if="place.planet"
                            ><br />
                            Planet:
                            <a :href="fixtureLink('?view=' + encodeURIComponent(place.planet))">{{
                              place.planet
                            }}</a>
                            ({{ place.on }})</template
                          ><template v-if="place.ground"
                            ><br />
                            Atmosphere: ({{ place.ground }})</template
                          ></template
                        ></template
                      >
                    </td>
                    <td v-if="scenario !== 'missing'">
                      Slot: {{ item.slot }}<br />
                      <template v-if="item.condition !== 'Ready'"
                        ><span class="warning">{{ item.condition }}</span><br
                      /></template>
                      <div v-if="item.type === 'Power cell'" style="padding: 1px">
                        <component
                          :is="'coloured-status-bar3'"
                          :title="charge(item)"
                          :value="item.condition === 'Low charge' ? 18 : 92"
                          value-max="100"
                          style="display: block; height: 20px; width: 200px"
                        >
                          <div class="csb3-flexbar">
                            <div class="csb3-bararea">
                              <div class="csb3-bar" :style="{ width: level(item) }"></div>
                              <div class="csb3-text-overlay" :title="charge(item)">
                                {{ charge(item) }}
                              </div>
                            </div>
                          </div>
                        </component>
                      </div>
                    </td>
                    <td align="center" valign="top" class="inventoryStatusIcons">
                      <a
                        :href="
                          fixtureLink(
                            '/members/cockpit/travel/directed.php?travelClass=1&supplied=1',
                          )
                        "
                        ><img
                          :src="placeholder"
                          width="20"
                          height="20"
                          alt="Set Destination"
                          title="Set Destination"
                      /></a>
                    </td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
              <p v-if="!rows.length">No items to display.</p>
            </template>

            <div v-else id="actions" class="inventory_action_pane">
              <div class="inventory_action_selector">
                <select id="eActionType" v-model="action" name="eActionType">
                  <optgroup label="Actions">
                    <option hidden disabled value="">Inventory Actions</option>
                    <option value="1">Assign / Unassign</option>
                    <option value="2">Rename</option>
                    <option value="24">Set Infotext</option>
                  </optgroup>
                </select>
              </div>
              <div class="inventory_action_details">
                <div id="inventory_action_errors"></div>
                <div
                  v-for="(one, value) in acts"
                  :id="'action_pane_' + value"
                  :key="value"
                  class="action_pane"
                  :class="{ hidden: value !== action }"
                >
                  <div class="action_pane_container name_panel">
                    <div class="name_panel_label">
                      <label :for="one.id">{{ one.label }}</label>
                    </div>
                    <div class="name_panel_field">
                      <input
                        :id="one.id"
                        v-model="drafts[value]"
                        type="text"
                        :name="one.id"
                        size="25"
                        maxlength="60"
                      />
                    </div>
                  </div>
                </div>
                <div class="inventory_action_go">
                  <input
                    id="button-submit"
                    type="button"
                    name="button-submit"
                    value="Process"
                    class="chunky_button"
                    @click="process"
                  />
                </div>
                <output aria-label="Inventory feedback" aria-live="polite">{{ receipt }}</output>
              </div>
            </div>
          </template>
        </form>
      </div>

      <component :is="view" v-else-if="view" :scenario="scenario" />
      <EquipmentFixture
        v-else-if="screen === 'Equipment'"
        :items="data"
        :return-href="inventoryLink('Items')"
      />
      <section v-else class="destination">
        <h1>{{ related[0]?.id === screen ? related[0].name : screen }}</h1>
        <ul v-if="related.length">
          <li v-for="item in related" :key="item.id">
            {{ item.name }} · {{ item.type }} · {{ item.room }} · {{ item.condition }}
          </li>
        </ul>
        <p v-else-if="screen === 'Ships'">
          <a :href="native ? './native.html' : previewLink('./ships.html')"
            >Open the fictional fleet</a
          >
        </p>
        <p v-else>No entries in this fictional account.</p>
        <a :href="inventoryLink('Items')">Return to items</a>
      </section>
    </div>

    <div class="swc-content-rightmenu" role="navigation" aria-label="Inventory">
      <ul class="menuswapper">
        <li
          v-for="(words, name) in swapper"
          :key="name"
          v-press="() => (opened = name)"
          :data-menu-target="name"
          :class="{ selected: opened === name }"
        >
          <img :src="placeholder" width="24" height="24" :alt="words" :title="words" />
        </li>
      </ul>
      <div id="menucontentarea" class="menucontentarea">
        <div class="rightmenuheader">
          <div class="header">
            <img :src="placeholder" width="14" height="14" alt="" /><span class="menuheaderoffset"
              >&nbsp;&nbsp;Information</span
            >
          </div>
          <ul class="menu">
            <li><span style="font-weight: bold" title="General">General</span></li>
          </ul>
          <div>
            <div class="menucell" style="padding: 2px 3px 3px">
              <div v-bind="{ align: 'center' }">
                <img
                  class="blockImage"
                  :src="placeholder"
                  width="100"
                  height="100"
                  alt="Aster Vale"
                /><span style="font-weight: bold">Aster Vale</span>
                <div><strong>Freelance</strong></div>
                <table>
                  <tbody>
                    <tr>
                      <td><strong>HP</strong></td>
                      <td>
                        <span>42</span> / <span>42</span><br /><span id="menu_HPStatus"
                          ><span class="hp_status hp_unharmed">Unharmed</span></span
                        >
                      </td>
                    </tr>
                    <tr>
                      <td><strong>Level</strong></td>
                      <td>3</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <ul class="menu">
            <li><span style="font-weight: bold" title="Location">Location</span></li>
          </ul>
          <div>
            <div class="menucell" style="padding: 2px 3px 3px">Onboard the Morrow Lantern</div>
          </div>
        </div>
        <div v-for="grouping in controls" :key="grouping.section" class="rightmenuheader">
          <div class="header">
            <img :src="placeholder" width="14" height="14" alt="" /><span class="menuheaderoffset"
              >&nbsp;&nbsp;{{ grouping.section }}</span
            >
          </div>
          <ul v-for="link in grouping.links" :key="link.view" class="menu">
            <li>
              <a
                :href="fixtureLink('?view=' + encodeURIComponent(link.view))"
                :aria-current="screen === link.view ? 'page' : undefined"
                >{{ link.words }}</a
              >
            </li>
          </ul>
        </div>
        <div class="rightmenuheader">
          <div class="header">
            <img :src="placeholder" width="14" height="14" alt="" /><span class="menuheaderoffset"
              >&nbsp;&nbsp;Inventory</span
            >
          </div>
        </div>
        <div v-show="factionGear" id="inventoryfaction">
          <div id="innerinventory-faction">
            <div class="rightmenuitem">
              <span v-press="() => (factionGear = false)">Personal</span>
              <div class="switchIcon"></div>
              <span class="invSelected">Faction</span>
            </div>
          </div>
          <div class="inventory-item">
            <span class="inventoryIcon"></span>
            <div class="inventory-data-area">
              <div><span>Faction ships</span></div>
              <div><span>Access Denied</span></div>
            </div>
          </div>
        </div>
        <div v-show="!factionGear" id="inventorypersonal">
          <div id="innerinventory-personal">
            <div class="rightmenuitem">
              <span class="invSelected">Personal</span>
              <div class="switchIcon"></div>
              <span v-press="() => (factionGear = true)" class="inventory-menu-faction-switcher"
                >Faction</span
              >
            </div>
          </div>
          <div>
            <div v-for="name in categories" :key="name" class="inventory-item">
              <a
                class="inventoryIcon"
                :class="inventorySprite(name)"
                :href="inventoryLink(name)"
                :aria-label="'View ' + name"
              ></a>
              <div class="inventory-data-area">
                <div>
                  <a
                    :href="inventoryLink(name)"
                    :aria-current="screen === name ? 'page' : undefined"
                    >{{ name }}</a
                  >
                </div>
                <div>
                  <a :href="inventoryLink(name)" :aria-label="count(name) + ' ' + name">{{
                    count(name)
                  }}</a>
                </div>
              </div>
            </div>
            <div class="inventory-item">
              <a
                class="inventoryIcon"
                :href="fixtureLink('?view=Stocks')"
                aria-label="View Stocks"
              ></a>
              <div class="inventory-data-area">
                <div><a :href="fixtureLink('?view=Stocks')">Stocks</a></div>
                <div><a :href="fixtureLink('?view=Stocks')" aria-label="0 Stocks">0</a></div>
              </div>
            </div>
          </div>
          <ul v-for="name in ['Market', 'Vendors']" :key="name" class="menudark">
            <li><a :href="fixtureLink('?view=' + name)">{{ name }}</a></li>
          </ul>
          <ul class="menudark">
            <li>
              <a :href="fixtureLink('?view=Permissions')">Permissions</a>
              <ul>
                <li>
                  <a :href="fixtureLink('?view=Station Permissions')">Station Permissions</a>
                </li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>

  <footer class="preview-strip">
    <span>Fictional items · Local fixture</span>
    <template v-if="screen === 'Items'">
      <button v-if="rows.length" type="button" @click="update">Simulate update</button>
      <a :href="previewLink(data.length ? '?case=empty' : '?')">{{
        data.length ? 'Empty inventory' : 'Full inventory'
      }}</a>
    </template>
    <PreviewLinks inventory="items" :native="native" />
  </footer>
</template>

<style>
.inventory .csb3-bararea {
  position: relative;
  overflow: hidden;
  height: 20px;
  background: #000;
}

.inventory .csb3-bar {
  height: 100%;
  background: #1a625d;
}

.inventory .csb3-text-overlay {
  position: absolute;
  inset: 0;
  text-align: center;
  color: #fff;
}

.inventory .hidden {
  display: none;
}
</style>
