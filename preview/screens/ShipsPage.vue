<script setup lang="ts">
// The game's inventory form in its Graphic view, with the same classes and attributes. The ships are
// invented, and small handlers answer in place of the game.
import { onMounted, ref, useTemplateRef } from 'vue'
import { defaults } from '../../src/settings/model'
import { paintPlaceholder } from '../placeholder'
import { previewLink, previewTheme } from '../theme'
import { holdings } from './holdings-data'
import { access, people, tags, total, type Craft } from './ships-data'

const props = defineProps<{ scenario: string | null }>()
const kind = holdings(new URLSearchParams(location.search).get('entityType'), props.scenario)
const every = kind.list
const lower = kind.title.toLowerCase()
const ships = ref(every)
const long = props.scenario === 'dense'
const form = useTemplateRef<HTMLFormElement>('form')
const action = ref('')
const refusal = ref('')
const asking = ref('')
const flash = ref('')
const panel = ref('')
const search = ref('')
const filter = ref('')
/** How far the selection of a long list reaches: only some, this page, or all pages. */
const reach = ref<'' | 'page' | 'all'>('')
const numbers = ref(false)

// Neutral placeholders in the size of the game's thumbnails.
const pictures = new Map<string, string>()
function picture({ type }: Craft) {
  const known = pictures.get(type)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = 100
  canvas.height = 100
  const drawing = document.createElement('canvas')
  drawing.width = 300
  drawing.height = 300
  paintPlaceholder(drawing, pictures.size)
  canvas.getContext('2d')?.drawImage(drawing, 0, 0, 100, 100)
  const url = canvas.toDataURL()
  pictures.set(type, url)
  return url
}

const native = location.pathname.endsWith('/native-screens.html')
const link = (view: string) =>
  native || previewTheme === defaults.theme ? '?view=' + view : previewLink('?view=' + view)
/** Stands in for the game's icons. */
const icon =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><path d="M5 5h14v14H5z" fill="none" stroke="%238ea3b3" stroke-width="2"/></svg>'
const tabs = ['Owned', 'Assigned', kind.tab]
const views = ['Text', 'Graphic', 'Tree', 'Summary']
const panels = [
  { title: 'Sorting', target: '#divSort' },
  { title: 'Filtering', target: '#divFilter' },
  { title: 'Export', target: '#divExport' },
]
const bars = ({ hull, shields, ionic }: Craft) =>
  kind.bars.map(([tag, title], index) => ({
    tag,
    title,
    load: [hull, shields, ionic][index] ?? hull,
  }))
const at = (point: readonly [number, number]) => `(${point[0]}, ${point[1]})`

const boxes = () => [...(form.value?.querySelectorAll<HTMLInputElement>('.id-selector') ?? [])]
const chosen = () => {
  const ids = new Set(boxes().flatMap((box) => (box.checked ? box.value : [])))
  return ships.value.filter(({ id }) => ids.has(id))
}
const field = (name: string) => {
  const control = form.value?.elements.namedItem(name)
  return control instanceof RadioNodeList ||
    control instanceof HTMLInputElement ||
    control instanceof HTMLTextAreaElement
    ? control.value.trim()
    : ''
}
const ticked = (id: string) =>
  !!form.value?.querySelector<HTMLInputElement>('#' + CSS.escape(id))?.checked

// Like the game, this sets the boxes from code, so they fire no change event.
function select(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  const { value } = event.target
  for (const box of boxes()) {
    const ship = ships.value.find(({ id }) => id === box.value)
    box.checked = value === 'ALL' || (value !== 'NONE' && ship?.tag === value)
  }
  reach.value = long && value === 'ALL' ? 'page' : ''
}
function clearAll() {
  for (const box of boxes()) box.checked = false
  reach.value = ''
}

function toggle(target: string) {
  panel.value = panel.value === target ? '' : target
}
// Like the game, one listener handles all pictures and links without an address.
onMounted(() =>
  form.value?.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return
    const opens = target.closest<HTMLElement>('img.ui-toggler')?.dataset.target
    if (opens) toggle(opens)
    else if (target.closest('.inventory-set-tag-selection')) reach.value = 'all'
    else if (target.closest('.inventory-clear-tag-selection')) clearAll()
  }),
)
function narrow() {
  filter.value = search.value.trim()
  const words = filter.value.toLowerCase()
  ships.value = every.filter(({ name }) => name.toLowerCase().includes(words))
  panel.value = ''
}

function assign(selected: readonly Craft[]) {
  const name = field('strAssignEntityName')
  if (name && !people.includes(name)) return `Could not find ${name}.`
  const [commander, pilot] = ['eAssignTypeAssign_Commander', 'eAssignTypeAssign_Pilot'].map(ticked)
  if (!commander && !pilot) return 'Choose commander, pilot or both.'
  for (const ship of selected) {
    if (commander) ship.commander = name
    if (pilot) ship.pilot = name
  }
  return ''
}
function rename(selected: readonly Craft[]) {
  const name = field('strNewName')
  if (!name) return 'You must enter a name.'
  selected.forEach((ship, index) => {
    ship.name = numbers.value ? `${name} ${index + 1}` : name
  })
  return ''
}
const tasks: Readonly<Record<string, (selected: readonly Craft[]) => string>> = {
  1: assign,
  2: rename,
  12(selected) {
    const open = access[Number(field('intAccess') || NaN)]
    if (!open) return 'Choose who may enter.'
    for (const ship of selected) ship.access = open.replace(' Only', '')
    return ''
  },
  24(selected) {
    for (const ship of selected) ship.info = field('infotext')
    return ''
  },
}
function process() {
  const selected = chosen()
  refusal.value = ''
  asking.value = ''
  flash.value = ''
  if (!selected.length) refusal.value = 'You must select at least one entity.'
  else if (['3', '31'].includes(action.value)) asking.value = action.value
  else {
    refusal.value = tasks[action.value]?.(selected) ?? 'The preview does not do this.'
    if (!refusal.value) flash.value = `${selected.length} updated.`
  }
}
function change() {
  refusal.value = ''
  asking.value = ''
}
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="flash" class="flash-msg" role="status">{{ flash }}</div>
  </div>
  <div class="inventory">
    <form id="sort" name="sort" @submit.prevent>
      <div v-show="panel === '#divSort'" id="divSort" class="ships-panel">
        <h2>Sort By</h2>
        <label><input type="checkbox" /> NAME</label>
        <input type="button" value="Cancel" @click="toggle('#divSort')" />
      </div>
    </form>
    <form id="filter-form" name="filter-form" @submit.prevent="narrow">
      <div v-show="panel === '#divFilter'" id="divFilter" class="ships-panel">
        <h2>Filter</h2>
        <label>Name <input v-model="search" type="text" /></label>
        <input id="filter-submit" type="button" value="Filter" @click="narrow" />
        <input type="button" value="Cancel" @click="toggle('#divFilter')" />
      </div>
    </form>
    <form id="export" name="export" @submit.prevent>
      <div v-show="panel === '#divExport'" id="divExport" class="ships-panel">
        <h2>Export</h2>
        <label><input type="radio" name="format" value="CSV" checked /> CSV</label>
        <input type="button" value="Cancel" @click="toggle('#divExport')" />
      </div>
    </form>

    <form id="inventory-form" ref="form" name="inventory" @submit.prevent>
      <template v-for="end in ['top', 'bottom']" :key="end">
        <div v-if="end === 'bottom'" class="inventory_action_pane">
          <div class="inventory_action_selector">
            <select id="eActionType" v-model="action" name="eActionType" @change="change">
              <optgroup label="Actions">
                <option hidden disabled value="">Inventory Actions</option>
                <option value="1">Assign / Unassign</option>
                <option value="2">Rename</option>
                <option value="3">Makeover</option>
                <option value="12">Set Open To</option>
                <option value="5">Modify Crewlist</option>
                <option value="24">Set Infotext</option>
                <option value="7">Show on Galactic Map</option>
                <option value="31">Export IDs</option>
                <option value="18">Create Party</option>
              </optgroup>
            </select>
          </div>
          <div class="inventory_action_details">
            <div id="inventory_action_errors">{{ refusal }}</div>
            <div id="action_pane_1" class="action_pane" :class="{ hidden: action !== '1' }">
              <div class="action_pane_container">
                <div class="name_panel">
                  <div class="name_panel_label"><label for="autocomplete_ap1">Name</label></div>
                  <div class="name_panel_field">
                    <input
                      id="autocomplete_ap1"
                      type="text"
                      autocomplete="off"
                      name="strAssignEntityName"
                      class="ui-autocomplete-input"
                    />
                  </div>
                </div>
                <div v-for="(role, index) in kind.roles" :key="role" class="input_pane">
                  <div class="input_pane_label">
                    <label :for="'eAssignTypeAssign_' + role">{{ role }}</label>
                  </div>
                  <div class="input_pane_field">
                    <input
                      :id="'eAssignTypeAssign_' + role"
                      type="checkbox"
                      name="eAssignTypeAssign[]"
                      :value="index + 1"
                    />
                  </div>
                </div>
                <div class="input_pane">
                  <div class="input_pane_label"><label for="assignreason_1">Reason</label></div>
                  <div class="input_pane_field">
                    <input id="assignreason_1" type="text" size="25" name="strAssignReason" />
                  </div>
                </div>
              </div>
              <div class="action_help_text">
                Enter the character or faction to assign. Leave the field blank to unassign.
              </div>
            </div>
            <div id="action_pane_2" class="action_pane" :class="{ hidden: action !== '2' }">
              <div class="action_pane_container">
                <div class="name_panel">
                  <div class="name_panel_label"><label for="strNewName">New Name</label></div>
                  <div class="name_panel_field">
                    <input id="strNewName" type="text" name="strNewName" size="25" />
                  </div>
                </div>
                <div class="input_pane">
                  <div class="input_pane_label">
                    <label for="multiName">Include Numbers?</label>
                  </div>
                  <div class="input_pane_field">
                    <input
                      id="multiName"
                      v-model="numbers"
                      type="checkbox"
                      name="doMultiName"
                      class="ui-toggler"
                      data-target="#zeroPadPane"
                    />
                  </div>
                </div>
                <div id="zeroPadPane" class="input_pane" :class="{ hidden: !numbers }">
                  <div class="input_pane_label"><label for="zeroPad">Leading Zeros?</label></div>
                  <div class="input_pane_field">
                    <input id="zeroPad" type="checkbox" name="doZeroPad" checked />
                  </div>
                </div>
              </div>
              <div class="action_help_text">Enter the new name for the selected entities.</div>
            </div>
            <div id="action_pane_3" class="action_pane" :class="{ hidden: action !== '3' }">
              <div class="action_pane_container">
                <div class="name_panel">
                  <div class="name_panel_label"><label for="autocomplete_ap2">Name</label></div>
                  <div class="name_panel_field">
                    <input id="autocomplete_ap2" type="text" name="strMakeoverEntityName" />
                  </div>
                </div>
              </div>
              <div class="action_help_text">Enter the character or faction to transfer to.</div>
            </div>
            <div id="action_pane_5" class="action_pane" :class="{ hidden: action !== '5' }">
              <div class="action_pane_container">
                <div id="name_panel" class="name_panel">
                  <div class="name_panel_label">
                    <label id="nameLabel" for="autocomplete_ap3">Name</label>
                  </div>
                  <div class="name_panel_field">
                    <input
                      id="autocomplete_ap3"
                      type="text"
                      autocomplete="off"
                      name="strHandle"
                      class="ui-autocomplete-input"
                    />
                    <br />
                    (Multiple separated by semicolon)
                  </div>
                </div>
                <div
                  v-for="(right, index) in ['Allow Access', 'Remove', 'Remove All', 'Deny Access']"
                  :key="right"
                  class="input_pane"
                >
                  <div class="input_pane_label">
                    <label :for="'crewlist_' + index">{{ right }}</label>
                  </div>
                  <div class="input_pane_field">
                    <input
                      :id="'crewlist_' + index"
                      type="radio"
                      name="intOptionCrewlist"
                      :value="index + 1"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div id="action_pane_7" class="action_pane" :class="{ hidden: action !== '7' }"></div>
            <div id="action_pane_12" class="action_pane" :class="{ hidden: action !== '12' }">
              <div class="action_pane_container">
                <strong>Set Open To:</strong>
                <div class="action_pane_checkbox_list_horizontal padded">
                  <label v-for="(group, index) in access" :key="group">
                    <input type="radio" class="parental_checkbox" name="intAccess" :value="index" />
                    {{ group }}
                  </label>
                </div>
              </div>
            </div>
            <div id="action_pane_24" class="action_pane" :class="{ hidden: action !== '24' }">
              <div class="action_pane_container name_panel">
                <div class="name_panel_label"><label for="infotext">Infotext</label></div>
                <div class="name_panel_field">
                  <input id="infotext" type="text" name="infotext" size="60" maxlength="60" />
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
            <div v-show="asking" id="action_confirm_pane" class="tableheader">
              <div
                v-for="{ value, title } in [
                  { value: '3', title: 'Confirm Asset Makeover' },
                  { value: '31', title: 'Export IDs' },
                ]"
                v-show="asking === value"
                :id="'action_confirm_pane_' + value"
                :key="value"
                class="action_confirm_pane"
              >
                <div>
                  <h2>{{ title }}</h2>
                </div>
                <div class="acp_details_box background"></div>
                <div class="acp_buttons">
                  <input type="button" value="No" class="chunky_button" @click="asking = ''" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="inventory_header">
          <div class="inventory_options">
            <img
              v-for="{ title, target } in panels"
              :key="title"
              :src="icon"
              :alt="title"
              :title="title"
              class="ui-toggler"
              :data-target="target"
            /><a :href="link('Tags').replace('?', 'tags/index.html?')"
              ><img :src="icon" alt="Manage Tags" title="Manage Tags" /></a
            ><a v-if="kind.title !== 'Ships'" :href="link('Manifests')"
              ><img :src="icon" alt="Manage Manifests" title="Manage Manifests"
            /></a>
          </div>
          <div class="inventory_view_options">
            <a v-for="view in views" :key="view" :href="link(view)">
              <b v-if="view === 'Graphic'">
                <img :src="icon" class="border3" title=" Graphic " alt=" Graphic " />
              </b>
              <img v-else :src="icon" :title="view" :alt="view" />
            </a>
          </div>
          <div class="inventory_middle">
            <span class="not-breakable">
              <template v-for="(tab, index) in tabs" :key="tab">
                <span v-if="!index" class="active"
                  ><a :href="link(kind.title)">[My {{ tab }} {{ kind.title }}]</a></span
                >
                <a v-else :href="link(tab)">[My {{ tab }} {{ kind.title }}]</a>
              </template> </span
            ><br />
            <!-- The game writes no range above an empty list. -->
            <span v-if="ships.length" class="active">[ 1 - {{ ships.length }} ]</span>
            <a v-if="long" :href="link('Next')">[ {{ every.length + 1 }} - {{ total }} ]</a>
          </div>
        </div>
        <div class="inventory_select">
          <div class="select_dropdown_area">
            <b>Select:</b>
            <select size="1" class="tagSelection" aria-label="Select" @change="select">
              <option value="NONE" data-selectmode="0">None</option>
              <option value="ALL" data-selectmode="-3">All {{ kind.title }}</option>
              <template v-if="long">
                <option v-for="tag in tags" :key="tag" :value="tag">{{ tag }}</option>
              </template>
            </select>
          </div>
          <div class="bookmark_area">
            <a :href="link('Ships')" title="Bookmark Current Inventory View Link">
              <img :src="icon" alt="#" />
            </a>
          </div>
        </div>

        <template v-if="end === 'top'">
          <div id="divSelectMsg" class="tableheader highlightHover hidden"></div>
          <div
            id="inventory-page-selected"
            class="tableheader highlightHover"
            :class="{ hidden: reach !== 'page' }"
          >
            All <b class="inventory-total-checked">{{ ships.length }}</b> entities on this page are
            selected.
            <a class="inventory-set-tag-selection"
              ><u
                >Select all <b class="inventory-tag-checked">{{ total }}</b> in this inventory.</u
              ></a
            >
          </div>
          <div
            id="inventory-all-selected"
            class="tableheader highlightHover"
            :class="{ hidden: reach !== 'all' }"
          >
            <b class="inventory-tag-checked">{{ total }}</b> entities are selected.
            <a class="inventory-clear-tag-selection"><u>Clear selection.</u></a>
          </div>
          <table class="inventory_list_table">
            <tbody>
              <tr class="header">
                <td
                  v-for="(head, index) in [
                    'Select',
                    'Type',
                    'Assign To',
                    'Location',
                    'Status',
                    '',
                    'Options',
                  ]"
                  :key="index"
                >
                  {{ head }}
                </td>
              </tr>
              <tr v-if="filter" class="filter_row">
                <td colspan="7">Filter: Name contains {{ filter }}</td>
              </tr>
              <tr v-if="!ships.length" class="empty_row">
                <td colspan="7">
                  {{ filter ? `No ${lower} match the filter.` : `No ${kind.title} to Display.` }}
                </td>
              </tr>
            </tbody>
            <tbody v-for="(ship, index) in ships" :key="ship.id">
              <tr
                :id="'invent_2:' + ship.id"
                class="inventory_entity_row"
                :class="index % 2 ? 'even' : 'odd'"
                :data-id="ship.id"
                data-marketcost="0"
                :data-name="ship.name"
                :data-typename="ship.type"
                :data-typeid="ship.typeId"
              >
                <td rowspan="1" align="center">
                  <input
                    type="checkbox"
                    name="ID[]"
                    :value="ship.id"
                    :title="'ID: ' + ship.id"
                    data-unprotected="1"
                    class="id-selector parental_checkbox"
                    @change="reach = ''"
                  />
                </td>
                <td class="inventory_image" width="100" :data-uid="'2:' + ship.id">
                  <a
                    :href="picture(ship)"
                    rel="lightbox"
                    :title="ship.type + ' ' + ship.name"
                    @click.prevent="flash = 'Large picture of ' + ship.name"
                  >
                    <img
                      :src="picture(ship)"
                      class="blockImage"
                      width="100"
                      height="100"
                      :alt="ship.type + ' ' + ship.name"
                      loading="lazy"
                    />
                  </a>
                </td>
                <td valign="top" :class="{ 'protected-asset': ship.protected }">
                  ID# <a :href="link('Ship')">{{ ship.id }}</a><br />
                  <strong
                    ><span
                      :id="'name_' + ship.id"
                      :class="{ 'protected-asset-font': ship.protected }"
                      ><span class="textInlineEdit" data-maxlength="50">{{ ship.name }}</span></span
                    ></strong
                  ><br />
                  Info: <span class="textInlineEdit">{{ ship.info || '...' }}</span><br />
                  <template v-for="(role, turn) in kind.roles" :key="role">
                    {{ role }}:
                    <span class="textInlineEdit">{{
                      [ship.commander, ship.pilot][turn] || 'None'
                    }}</span><br />
                  </template>
                  <template v-for="[label, value] in ship.facts" :key="label">
                    {{ label }}: {{ value }}<br />
                  </template>
                </td>
                <td valign="top" class="inventory_location">
                  <template v-if="ship.place.inside">
                    Passenger in: {{ ship.place.inside[0] }} <em>{{ ship.place.inside[1] }}</em> (<a
                      :href="link('Holder')"
                      >#90{{ index }}</a
                    >)<br />Room: {{ ship.place.inside[2] }}<br />
                  </template>
                  Sector: <a :href="link('Map')" target="_blank">{{ ship.place.sector }}</a><br />
                  System: <a :href="link('Map')" target="_blank">{{ ship.place.system[0] }}</a>
                  {{ at(ship.place.system[1])
                  }}<template v-if="ship.place.planet"
                    ><br />
                    Planet: <a :href="link('Map')" target="_blank">{{ ship.place.planet[0] }}</a>
                    {{ at(ship.place.planet[1]) }}</template
                  ><template v-if="ship.place.air"
                    ><br />
                    Atmosphere: {{ at(ship.place.air) }}</template
                  >
                </td>
                <td width="220" valign="top">
                  <div v-for="{ tag, title, load } in bars(ship)" :key="tag">
                    <component
                      :is="tag + '-bar3'"
                      :[tag]="load[0]"
                      :[`${tag}-initial`]="load[0]"
                      :[`${tag}-max`]="load[1]"
                    >
                      <component
                        :is="'coloured-status-bar3'"
                        :value="load[0]"
                        :value-max="load[1]"
                        :icon-title="tag === 'hp' ? undefined : title"
                        :tooltip-prefix="title"
                        ><div :title="`${title}: ${load[0]} / ${load[1]}`">
                          {{ load[0] }} / {{ load[1] }}
                        </div></component
                      >
                    </component>
                  </div>
                </td>
                <td class="inventoryStatusIcons">
                  <a :href="link('Travel')"
                    ><img :src="icon" alt="Set Destination" title="Set Destination"
                  /></a>
                  <img
                    v-if="ship.access"
                    :src="icon"
                    :alt="'Open To ' + ship.access"
                    :title="'Open To ' + ship.access"
                  />
                </td>
                <td align="center">
                  <template v-if="kind.bars.length">
                    <a :href="link('Stats')">Show Stats</a><br />
                  </template>
                  <a v-if="kind.title === 'Ships'" :href="link('Garrison')">Infantry Garrison</a>
                </td>
              </tr>
            </tbody>
          </table>
        </template>
      </template>
    </form>
  </div>
</template>

<style>
.ships-panel {
  position: absolute;
  z-index: 102;
  top: 120px;
  left: 120px;
  width: 300px;
  padding: 12px;
  background: #003750;
  color: #ccc;
}
</style>
