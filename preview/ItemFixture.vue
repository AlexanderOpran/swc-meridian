<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { defaults } from '../src/settings/model'
import { items, type Item } from './item-data'
import EquipmentFixture from './EquipmentFixture.vue'
import PreviewLinks from './PreviewLinks.vue'
import { previewLink, previewTheme } from './theme'

const params = new URLSearchParams(location.search)
const category = params.get('entityType')
const screen =
  params.get('view') ?? (category === 'RawMaterials' ? 'Raw Materials' : category) ?? 'Items'
const scenario = params.get('case')
const native = location.pathname.endsWith('/native-items.html')
const destinations = [
  'News',
  'Members',
  'Rules',
  'Events',
  'Community',
  'Reports',
  'Chat',
  'Messages',
  'Help',
  'About',
]
const categories = [
  'Ships',
  'Vehicles',
  'Stations',
  'Facilities',
  'Items',
  'NPCs',
  'Droids',
  'Creatures',
  'Raw Materials',
]
const controls = [
  { section: 'Control', links: ['Room Travel', 'Equipment', 'Party'] },
  { section: 'Manage', links: ['Character', 'Faction'] },
]
// The native form repeats its controls immediately before and after the listing.
const sections = ['header', 'above', 'listing', 'below', 'actions', 'footer'] as const
const data = ref(scenario === 'empty' ? [] : items())
const selected = ref<string[]>([])
const order = ref('original')
const filter = ref('all')
const showGroups = ref(true)
const panel = ref('')
const tag = ref('all')
const action = ref('assign')
const group = ref('')
const receipt = ref('')
const drafts = ref<Record<string, string>>({})
let panelOpener: HTMLButtonElement | undefined

const rows = computed(() => {
  const result = data.value.filter((item) => {
    if (filter.value === 'ready') return item.condition === 'Ready'
    if (filter.value === 'warning') return item.condition !== 'Ready'
    return true
  })
  if (order.value === 'name') result.sort((a, b) => a.name.localeCompare(b.name))
  if (order.value === 'type') result.sort((a, b) => a.type.localeCompare(b.type))
  return result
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
  return name === 'Ships' ? 24 : 0
}

function closePanel() {
  panel.value = ''
  panelOpener?.focus()
}

async function togglePanel(name: 'sort' | 'filter', event: MouseEvent) {
  if (panel.value === name) {
    panel.value = ''
    return
  }
  if (event.currentTarget instanceof HTMLButtonElement) panelOpener = event.currentTarget
  panel.value = name
  await nextTick()
  document
    .querySelector<HTMLSelectElement>(name === 'sort' ? '#sort select' : '#filter-form select')
    ?.focus()
}

function updateSelection() {
  const next = new Set(selected.value)
  for (const item of rows.value) {
    if (tag.value === 'none' || (tag.value === 'invert' && next.has(item.id))) next.delete(item.id)
    else next.add(item.id)
  }
  selected.value = [...next]
}

function applyGroup() {
  if (!selected.value.length || (action.value === 'assign' && !group.value.trim())) return
  const name = action.value === 'assign' ? group.value.trim() : 'Unassigned'
  for (const item of data.value) {
    if (selected.value.includes(item.id)) item.group = name
  }
  receipt.value = 'Updated ' + selected.value.length + ' selected · ' + name
}

async function rename(item: Item) {
  drafts.value[item.id] = item.name
  await nextTick()
  document.querySelector<HTMLInputElement>('#item-name-' + item.id)?.select()
}

async function finish(item: Item, save: boolean) {
  if (save) {
    const name = drafts.value[item.id]?.trim()
    if (!name) return
    item.name = name
  }
  delete drafts.value[item.id]
  await nextTick()
  document.getElementById('rename-' + item.id)?.focus()
}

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
          <li><a :href="fixtureLink('?view=Overview')">Overview</a></li>
        </ul>
        <ul>
          <li v-for="name in destinations" :key="name">
            <a :href="fixtureLink('?view=' + name)">{{ name }}</a>
          </li>
        </ul>
      </div>
      <div class="header_header">
        <div></div>
        <div></div>
        <div></div>
      </div>
      <div class="header_alertcontainer">
        <time datetime="12:46">Year 28 · Day 32</time>
        <a :href="fixtureLink('?view=Messages')">Messages</a>
        <a :href="fixtureLink('?view=Events')">Events</a>
        <a :href="fixtureLink('?view=Reports')">Reports</a>
      </div>
    </div>

    <div class="swc-content-left" role="main">
      <div v-if="screen === 'Items'" class="inventory">
        <form
          id="sort"
          :hidden="panel !== 'sort'"
          aria-label="Sort items"
          @submit.prevent="closePanel"
        >
          <label
            >Order by
            <select v-model="order" @keydown.esc.prevent="closePanel">
              <option value="original">Original order</option>
              <option value="name">Name</option>
              <option value="type">Type</option>
            </select>
          </label>
          <button type="submit" @keydown.esc.prevent="closePanel">Done</button>
        </form>
        <form
          id="filter-form"
          :hidden="panel !== 'filter'"
          aria-label="Filter items"
          @submit.prevent="closePanel"
        >
          <label
            >Status
            <select v-model="filter" @keydown.esc.prevent="closePanel">
              <option value="all">All items</option>
              <option value="ready">Ready</option>
              <option value="warning">Needs attention</option>
            </select>
          </label>
          <button type="submit" @keydown.esc.prevent="closePanel">Done</button>
        </form>
        <form id="export" hidden @submit.prevent></form>
        <form id="inventory-form" aria-label="Item inventory" @submit.prevent="applyGroup">
          <template v-for="section in sections" :key="section">
            <div v-if="section === 'header' || section === 'footer'" class="inventory_header">
              <div class="inventory_options">
                <button
                  type="button"
                  aria-controls="sort"
                  :aria-expanded="panel === 'sort'"
                  @click="togglePanel('sort', $event)"
                >
                  Sort
                </button>
                <button
                  type="button"
                  aria-controls="filter-form"
                  :aria-expanded="panel === 'filter'"
                  @click="togglePanel('filter', $event)"
                >
                  Filter
                </button>
              </div>
              <div class="inventory_view_options">
                <label><input v-model="showGroups" type="checkbox" /> Show groups</label>
              </div>
              <div class="inventory_middle">
                <span
                  ><span class="active"><a href="#inventory-form">[My Owned Items]</a></span></span
                >
                <span>Page <a href="#listing" aria-current="page">1</a></span>
                <a href="#actions">Actions</a>
              </div>
            </div>

            <div v-else-if="section === 'above' || section === 'below'" class="inventory_select">
              <select
                v-model="tag"
                class="tagSelection"
                :aria-label="'Selection ' + section + ' the list'"
              >
                <option value="all">Select this page</option>
                <option value="none">Clear this page</option>
                <option value="invert">Invert this page</option>
              </select>
              <button type="button" :disabled="!rows.length" @click="updateSelection">Apply</button>
              <span>{{ rows.length }} shown · {{ selected.length }} selected</span>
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
                      <a :href="fixtureLink('?view=' + item.id)"
                        ><img
                          class="blockImage"
                          :src="item.art"
                          :alt="'View ' + item.name"
                          width="100"
                          height="100"
                      /></a>
                    </td>
                    <td>
                      <a :href="fixtureLink('?view=' + encodeURIComponent(item.type))">{{
                        item.type
                      }}</a><br />
                      <strong><span class="textInlineEdit">{{ item.name }}</span></strong>
                      <template v-if="showGroups"
                        ><br /><span class="textInlineEdit">{{ item.group }}</span></template
                      >
                      <div
                        v-if="drafts[item.id] !== undefined"
                        class="rename"
                        role="group"
                        :aria-label="'Rename ' + item.name"
                      >
                        <input
                          :id="'item-name-' + item.id"
                          v-model="drafts[item.id]"
                          type="text"
                          aria-label="Item name"
                          maxlength="120"
                          @keydown.enter.prevent="finish(item, true)"
                          @keydown.esc.prevent="finish(item, false)"
                        />
                        <button
                          type="button"
                          :disabled="!drafts[item.id]?.trim()"
                          @click="finish(item, true)"
                        >
                          Save
                        </button>
                        <button type="button" @click="finish(item, false)">Cancel</button>
                      </div>
                    </td>
                    <td class="inventory_location">
                      <em>{{ item.room }}</em><br />
                      <a :href="fixtureLink('?view=' + encodeURIComponent(item.location))">{{
                        item.location
                      }}</a>
                    </td>
                    <td v-if="scenario !== 'missing'">
                      <span :class="{ warning: item.condition !== 'Ready' }">{{
                        item.condition
                      }}</span><br />
                      Slot · {{ item.slot }}
                      <template v-if="item.type === 'Power cell'">
                        <br />
                        <div class="charge">
                          <component
                            :is="'coloured-status-bar3'"
                            class="charge-bar"
                            style="width: 200px"
                          >
                            <span :class="{ depleted: item.condition === 'Low charge' }">
                              {{ item.condition === 'Low charge' ? '18%' : '92%' }} charge · Sample
                            </span>
                          </component>
                        </div>
                      </template>
                    </td>
                    <td class="inventoryStatusIcons">
                      <a :href="fixtureLink('?view=' + item.id)"
                        ><img
                          src="./assets/items/info.svg"
                          width="18"
                          height="18"
                          :alt="'Details for ' + item.name"
                      /></a>
                    </td>
                    <td>
                      <button
                        :id="'rename-' + item.id"
                        type="button"
                        :aria-label="'Rename ' + item.name"
                        :disabled="drafts[item.id] !== undefined"
                        @click="rename(item)"
                      >
                        Rename
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p v-if="!rows.length">No items to display.</p>
            </template>

            <div v-else id="actions" class="inventory_action_pane">
              <div class="inventory_action_selector">
                <select id="eActionType" v-model="action" aria-label="Selection action">
                  <option value="assign">Assign group</option>
                  <option value="clear">Clear group</option>
                </select>
              </div>
              <div class="inventory_action_details">
                <label v-if="action === 'assign'"
                  >Group name
                  <input v-model="group" name="group" type="text" maxlength="60" required
                /></label>
                <button
                  type="submit"
                  :disabled="!selected.length || (action === 'assign' && !group.trim())"
                >
                  {{
                    action === 'assign' ? 'Assign group to selection' : 'Clear group for selection'
                  }}
                </button>
                <output aria-label="Inventory feedback" aria-live="polite">{{ receipt }}</output>
              </div>
            </div>
          </template>
        </form>
      </div>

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
        <li><a href="#menucontentarea">Inventory</a></li>
        <li><a :href="fixtureLink('?view=Help')">Help</a></li>
      </ul>
      <div id="menucontentarea" class="menucontentarea">
        <div v-for="grouping in controls" :key="grouping.section" class="rightmenuheader">
          <div class="header"><span class="menuheaderoffset">{{ grouping.section }}</span></div>
          <ul v-for="name in grouping.links" :key="name" class="menu">
            <li>
              <a
                :href="fixtureLink('?view=' + encodeURIComponent(name))"
                :aria-current="screen === name ? 'page' : undefined"
                >{{ name }}</a
              >
            </li>
          </ul>
        </div>
        <div class="rightmenuheader">
          <div class="header"><span class="menuheaderoffset">Inventory</span></div>
        </div>
        <div id="inventorypersonal">
          <div id="innerinventory-personal">
            <div class="rightmenuitem"><span class="invSelected">Personal</span></div>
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
          </div>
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
#inventory-form .charge {
  padding: 1px;
}

#inventory-form .charge-bar {
  display: block;
  overflow: hidden;
  border-radius: 2px;
  background: #192d3c;
  text-align: center;
  color: #fff;
  font-variant-numeric: tabular-nums;
}

#inventory-form .charge-bar span {
  display: block;
  background: linear-gradient(90deg, #1a625d 92%, transparent 92%);
  padding-inline: 5px;
}

#inventory-form .charge-bar .depleted {
  background: linear-gradient(90deg, #8b4617 18%, transparent 18%);
}
</style>
