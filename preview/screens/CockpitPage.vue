<script setup lang="ts">
// The markup follows a saved Cockpit and a saved Travel Planner, of a ship on its way to the ground
// and of one that travels down there. A ship that stands still, the messages and every other map are guesses in the same
// pattern.
import { computed, ref } from 'vue'
import { previewLink } from '../theme'
import CockpitPlan from './CockpitPlan.vue'
import { aster, craft, farwater, here, pictures, reach, type Bar } from './cockpit-data'
import GroundBoard from './GroundBoard.vue'
import { place } from './ground-data'

const props = defineProps<{ scenario: string | null }>()
const planning = new URLSearchParams(location.search).get('view') === 'Travel Planner'
const ship = craft(props.scenario)
const docked = props.scenario === 'docked'
const world = props.scenario === 'ground' ? place('walking') : null
const answer = ref({ text: '', warning: false })
const way = ref(
  docked
    ? null
    : world
      ? { text: 'Ground Travel to (10, 8)', place: '', goal: '', minutes: 6, seconds: 30 }
      : {
          text: 'Reaching surface of ',
          place: farwater.name,
          goal: '(3, 6)',
          minutes: 41,
          seconds: 15,
        },
)

const link = (view: string) => previewLink('?view=' + encodeURIComponent(view))
const menus = [
  {
    name: 'Ship ▼',
    links: ['Cockpit', 'Crewlist', 'Cargo', 'Navigation', 'Ship Events'],
    names: ['Stats', 'Crewlist', 'Cargo: Materials', 'Navigation', 'Ship Events'],
  },
  {
    name: 'Travel ▼',
    links: ['Room Travel', 'Descend', 'Travel Planner'],
    names: ['Room Travel', 'Descend', 'Travel Planner'],
  },
]
const keys = ['Infantry Garrison', 'Squadron', 'Weapons Overview']

const amount = (value: number, unit = '') => `${value.toLocaleString('en-US')} ${unit}`.trim()
const words = ([label, now, max, unit]: Bar) =>
  label.startsWith('Remaining') ? amount(now, unit) : `${amount(now, unit)} / ${amount(max, unit)}`
const about = computed(() =>
  ship.weapons.map(({ name, count, facts }) => ({
    name,
    count,
    note: `<ul>${[`Quantity: ${count}`, ...facts].map((fact) => `<li>${fact}</li>`).join('')}</ul>`,
  })),
)
const guards = ['hull-bar3', 'shield-bar3', 'ionic-bar3']
const picture = `${ship.type} ${ship.name}`

function set(goal: { place: string; square: string }) {
  if (world) {
    way.value = {
      text: `Ground Travel to ${goal.square}`,
      place: '',
      goal: '',
      minutes: 9,
      seconds: 0,
    }
    answer.value = { text: 'Your ground travel has begun.', warning: false }
    return
  }
  way.value = {
    text: 'Travelling to ',
    place: goal.place,
    goal: goal.square,
    minutes: 58,
    seconds: 0,
  }
  answer.value = { text: `Your destination is ${goal.place}.`, warning: false }
}
function refuse(text: string) {
  answer.value = { text, warning: true }
}
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="answer.text" class="flash-msg" :class="answer.warning ? 'flash-red' : 'flash-green'">
      {{ answer.text }}
    </div>
  </div>
  <div class="responsive cockpit_layout">
    <div class="cockpit_nav_row">
      <div class="cockpit_info_collapser" title="Hide/Show the side panel">
        <input type="button" value="◂" class="collapser_hide" />
      </div>
      <div class="cockpit_nav_bar">
        <div v-for="menu in menus" :key="menu.name" class="expander hoveractivate">
          <div><input :value="menu.name" type="button" /></div>
          <div class="tableheader expandhidden">
            <a
              v-for="(view, index) in menu.links"
              :key="view"
              :href="link(view)"
              :aria-label="menu.names[index]"
              ><input type="button" :value="menu.names[index]"
            /></a>
          </div>
        </div>
        <div v-for="key in keys" :key="key">
          <a :href="link(key)" :aria-label="key"><input type="button" :value="key" /></a>
        </div>
      </div>
    </div>
    <div class="cockpit_row">
      <div class="cockpit_info_area">
        <div class="tableheader half_size_images">
          <div style="text-align: center">
            <div class="shadow" style="display: inline-block">
              <a :href="pictures.ship" rel="lightbox" :title="picture"
                ><img
                  :src="pictures.ship"
                  class="blockImage"
                  width="100"
                  height="100"
                  :alt="picture"
                  :title="picture"
                  loading="lazy"
              /></a>
            </div>
          </div>
        </div>
        <div class="tableheader">
          <strong
            ><span :id="`rename_2_${ship.id}_1`" class="textInlineEdit">{{
              ship.name
            }}</span></strong
          ><br />
          ID: <a :href="link('Inventory')">#{{ ship.id }}</a><br />
          Owner: <a :href="link('Profile')">{{ ship.owner }}</a><br />
          Commander:
          <span :id="`assign1_2_${ship.id}_2`" class="textInlineEdit">{{ ship.commander }}</span
          ><br />
          Pilot:
          <span :id="`assign2_2_${ship.id}_3`" class="textInlineEdit">{{ ship.pilot }}</span><br />
          Infotext:
          <span :id="`infotext_2_${ship.id}_4`" class="textInlineEdit">{{ ship.infotext }}</span
          ><br />
        </div>
        <div class="tableheader hidden_when_small">
          <div class="padded">
            <img :src="pictures.icon" title="Squadron Size" alt="Squadron Size" />
            {{ ship.squadron }}
          </div>
        </div>
        <div class="tableheader">
          <div style="text-align: center"><strong>Garrison Information</strong></div>
          <table class="padded" width="100%">
            <tbody>
              <tr style="text-align: center">
                <td style="text-align: left">
                  <div>
                    <a :href="link('Infantry Garrison')"
                      ><img :src="pictures.icon" title="Infantry Size" alt="Infantry Size" />
                      {{ ship.infantry }}</a
                    >
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="ship.government" class="tableheader half_size_images">
          <span data-overlib-caption="Government" :data-overlib-text="ship.government"
            ><div style="text-align: center">
              <img :src="pictures.icon" alt="" height="70" width="70" /></div
          ></span>
        </div>
        <div class="tableheader">
          Sector: <a :href="link('Galaxy Map')" target="_blank">{{ reach.name }}</a><br />
          System: <a :href="link('Galaxy Map')" target="_blank">{{ aster.name }}</a> ({{ aster.x }},
          {{ aster.y }})<br />
          <template v-if="docked"
            >Station: <a :href="link('Inventory')">Kestrel Yard</a> (7, 9)</template
          >
          <template v-else
            >Planet: <a :href="link('Galaxy Map')" target="_blank">{{ farwater.name }}</a> ({{
              farwater.x
            }}, {{ farwater.y }})<br />
            <template v-if="world"
              >Surface: ({{ here.x }}, {{ here.y }})<br />Ground: ({{ world.here.x }},
              {{ world.here.y }})</template
            >
            <template v-else>Atmosphere: ({{ here.x }}, {{ here.y }})</template></template
          >
        </div>
        <div v-if="way" class="tableheader">
          {{ way.text }}<br v-if="world" /><template v-else><em>{{ way.place }}</em> in </template>
          <span
            data-years="0"
            data-days="0"
            data-hours="0"
            :data-minutes="way.minutes"
            :data-seconds="way.seconds"
            data-showseconds="1"
            data-small="0"
            >{{ way.minutes }} Minutes {{ String(way.seconds).padStart(2, '0') }} Seconds</span
          ><template v-if="way.goal"><br /><br />Destination {{ way.goal }}</template>
        </div>
        <div v-else class="tableheader">Docked</div>
        <div style="clear: both"></div>
      </div>
      <div class="cockpit_main_data">
        <CockpitPlan v-if="planning" :scenario="scenario" @set="set" @refuse="refuse" />
        <div v-else class="cockpit_twin_pane">
          <div id="map_resizable_region" class="cockpit_twin_left" style="order: -1">
            <div v-if="world">
              <GroundBoard :world="world" :here="world.here" :path="world.path ?? []" />
            </div>
            <div v-else>
              <div class="margin_auto" style="height: 400px; width: 400px; position: relative">
                <img
                  v-for="(layer, index) in [pictures.sky, pictures.frame]"
                  :key="layer"
                  :src="layer"
                  alt=""
                  :style="{
                    height: '400px',
                    width: '400px',
                    top: '0px',
                    left: '0px',
                    position: 'absolute',
                    zIndex: 11 + index,
                  }"
                />
              </div>
            </div>
          </div>
          <div class="cockpit_twin_right">
            <div class="margin_auto">
              <div style="text-align: center" class="cockpit_card">
                <div class="cockpit_card_header">Ship Stats</div>
                <table>
                  <tbody>
                    <tr v-for="(bar, index) in ship.guards" :key="bar[0]">
                      <td style="text-align: right">{{ bar[0] }}:</td>
                      <td>
                        <component :is="guards[index]"
                          ><component
                            :is="'coloured-status-bar3'"
                            :value="bar[1]"
                            :value-max="bar[2]"
                            ><div class="csb3-flexbar">
                              <img :src="pictures.icon" alt="" :title="bar[0]" />
                              <div class="csb3-text-overlay">{{ words(bar) }}</div>
                            </div></component
                          ></component
                        >
                      </td>
                    </tr>
                    <tr v-for="bar in ship.motion" :key="bar[0]">
                      <td style="text-align: right">
                        <span
                          v-if="bar[0].startsWith('Sensors')"
                          class="clickable ui-toggler"
                          data-target=".sensorSemiTrans, .fogSemiTrans"
                          >{{ bar[0] }}</span><template v-else>{{ bar[0] }}</template>:
                      </td>
                      <td>
                        <component :is="'coloured-status-bar3'" :value="bar[1]" :value-max="bar[2]"
                          ><div class="csb3-text-overlay">{{ words(bar) }}</div></component
                        >
                      </td>
                    </tr>
                    <tr>
                      <td style="text-align: right">Sensor Range:</td>
                      <td>
                        <img
                          v-for="step in ship.range"
                          :key="step"
                          :src="pictures.icon"
                          :title="String(ship.range)"
                          :alt="String(ship.range)"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td colspan="2" height="10">&nbsp;</td>
                    </tr>
                    <tr>
                      <td colspan="2">
                        <br />
                        <div style="text-align: center">
                          <img
                            v-for="mark in ship.marks"
                            :key="mark"
                            :src="pictures.icon"
                            height="30"
                            width="30"
                            :title="mark"
                            :alt="mark"
                          />
                          <a :href="link('Ship Events')"
                            ><img :src="pictures.icon" title="No New Event" alt="No New Event"
                          /></a>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style="text-align: center" class="cockpit_card">
                <div class="cockpit_card_header">Cargo Statistics</div>
                <table>
                  <tbody>
                    <tr v-for="bar in ship.cargo" :key="bar[0]">
                      <td style="text-align: right">{{ bar[0] }}:</td>
                      <td>
                        <component :is="'coloured-status-bar3'" :value="bar[1]" :value-max="bar[2]"
                          ><div class="csb3-text-overlay">{{ words(bar) }}</div></component
                        >
                      </td>
                    </tr>
                  </tbody>
                </table>
                <table>
                  <tbody>
                    <tr v-for="line in ship.size" :key="line">
                      <td>{{ line }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div v-if="about.length" style="text-align: center" class="cockpit_card">
                <div class="cockpit_card_header">
                  <a :href="link('Weapons Overview')">Weapons Summary</a>
                </div>
                <table>
                  <tbody>
                    <tr v-for="weapon in about" :key="weapon.name">
                      <td>
                        <img :src="pictures.gun" alt="" />
                        <span
                          :data-overlib-caption="'Weapon: ' + weapon.name"
                          :data-overlib-text="weapon.note"
                          >{{ weapon.name }}: {{ weapon.count }}</span
                        >
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div id="cockpitContextMenu" style="display: none"></div>
  </div>
</template>
