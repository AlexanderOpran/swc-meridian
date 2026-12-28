<script setup lang="ts">
// The markup follows two saved pages, Ground Travel and the scanner, before and during a fight with
// one group of animals, and Ground Travel on the way to another square. A crowd, an empty plain and
// the answers are guesses in its pattern.
import { computed, ref } from 'vue'
import GroundBoard from './GroundBoard.vue'
import { picture, place, side } from './ground-data'
import { marks } from './location-data'

const props = defineProps<{ scenario: string | null }>()
const scanning = new URLSearchParams(location.search).get('view') === 'Scanner'
const scenario = props.scenario
const world = place(scenario)
const here = ref(world.here)
const answer = ref('')
const path = ref(world.path ?? [])
const presses = ref(0)
const unfolded = ref(new Set<string>())
const tail = scenario ? '&case=' + scenario : ''
const to = (view: string) => `?view=${encodeURIComponent(view)}${tail}`

const menus = [
  { name: 'Travel ▼', links: ['Movement', 'Board'] },
  { name: '', links: ['Scanner'] },
  { name: '', links: ['Equipment'] },
  { name: '', links: ['Party'] },
  { name: 'Construction ▼', links: ['City Construction'] },
  { name: 'Actions ▼', links: ['Repair', 'Field Repairs'] },
  { name: 'Weapons ▼', links: ['Weapons Targeting', 'Weapons Overview'] },
]
const views: Readonly<Record<string, string>> = { Movement: 'Ground Travel' }
const near = ({ x, y }: { x: number; y: number }) => x === here.value.x && y === here.value.y
const lists = computed(() =>
  [
    { title: 'Visible at your location', packs: world.packs.filter(near) },
    { title: 'Visible at range', packs: world.packs.filter((pack) => !near(pack)) },
  ].filter(({ packs }) => packs.length),
)
const range = ({ x, y }: { x: number; y: number }) =>
  Math.floor(Math.hypot(x - here.value.x, y - here.value.y))
const tones = { Friend: 'Green', Enemy: 'Red', Neutral: 'Purple' } as const

function walk(event: SubmitEvent) {
  const form = event.currentTarget
  if (!(form instanceof HTMLFormElement)) return
  if (path.value.length) {
    presses.value += 1
    path.value = []
    answer.value = 'You stopped traveling.'
    return
  }
  const data = new FormData(form)
  const [x, y] = [Number(data.get('groundX')), Number(data.get('groundY'))]
  presses.value += 1
  here.value = { x, y }
  answer.value = `You walked to ${x}, ${y}.`
}
function fold(name: string) {
  const next = new Set(unfolded.value)
  if (!next.delete(name)) next.add(name)
  unfolded.value = next
}
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="answer" class="flash-msg flash-green">{{ answer }}</div>
  </div>
  <div class="cockpit_layout ground-fixture" :data-presses="presses">
    <div class="cockpit_nav_row">
      <div class="cockpit_info_collapser"><input type="button" value="◂" /></div>
      <div id="cockpit_nav_bar" class="cockpit_nav_bar">
        <div v-for="menu in menus" :key="menu.links[0]" :class="{ expander: menu.name }">
          <div v-if="menu.name"><input :value="menu.name" type="button" /></div>
          <div :class="{ 'tableheader expandhidden': menu.name }">
            <a
              v-for="link in menu.links"
              :key="link"
              :href="to(views[link] ?? link)"
              :aria-label="link"
              ><input type="button" :value="link"
            /></a>
          </div>
        </div>
      </div>
    </div>
    <div class="cockpit_row">
      <div id="cockpit_info_area" class="cockpit_info_area sticky">
        <div id="cockpit_party_info" class="tableheader">
          <img title="Party Size" alt="" /> {{ world.party }}
        </div>
        <div id="environmental_warning" class="tableheader protection_summary">
          <span class="protection_header">Environmental Status</span>
          <span
            class="protection_category"
            :class="world.status === 'Safe' ? 'success' : 'failure'"
            >{{ world.status }}</span
          >
        </div>
        <div id="subviews" class="cockpit_subviews tableheader">
          <div v-for="link in ['Movement', 'Board']" :key="link">
            <a :href="to(views[link] ?? link)" :aria-label="link"
              ><input type="button" :value="link"
            /></a>
          </div>
        </div>
      </div>
      <div class="cockpit_main_data responsive">
        <form id="pv_form" action="?" method="post" @submit.prevent="walk">
          <div id="marshalArea">
            <div class="cockpit_twin_pane">
              <div class="cockpit_twin_left" style="order: 1">
                <GroundBoard :world="world" :here="here" :path="path" />
              </div>
              <div class="cockpit_twin_right">
                <div v-if="scanning" id="vision_summary" class="vision_summary">
                  <div v-if="world.shots.length" class="combat_reports">
                    <a :href="to('Combat Events') + '&report=4'">
                      <div class="combat_report">
                        <div class="icon"><img alt="" /></div>
                        <div class="message">Battle Report - Year 31 Day 208, 14:06:52</div>
                        <div class="position">
                          ({{ world.shots[0]?.from.x }}, {{ world.shots[0]?.from.y }}) to ({{
                            world.shots[0]?.to.x
                          }}, {{ world.shots[0]?.to.y }})
                        </div>
                      </div>
                    </a>
                  </div>
                  <template v-for="list in lists" :key="list.title">
                    <div class="tableheader">
                      <strong>{{ list.title }}</strong>
                    </div>
                    <table width="100%">
                      <tbody>
                        <template v-for="pack in list.packs" :key="pack.name + pack.x">
                          <tr
                            class="visionSummaryHeader tableheader"
                            :data-pos="`[[${pack.x},${pack.y}]]`"
                          >
                            <td class="clickable">
                              <button type="button" @click="fold(pack.name + pack.x)">
                                {{ unfolded.has(pack.name + pack.x) ? '-' : '+' }}
                              </button>
                            </td>
                            <td>
                              <img :src="pack.icon" alt="Squad" title="Squad" width="20" />
                            </td>
                            <th>{{ pack.name }}</th>
                          </tr>
                          <tr
                            v-for="one in pack.beings"
                            :key="one.uid"
                            class="visionSummary"
                            :class="{ hidden: !unfolded.has(pack.name + pack.x) }"
                          >
                            <td :id="'vsb_' + one.uid.replace(':', '_')" colspan="3">
                              <table width="100%">
                                <tbody>
                                  <tr>
                                    <td rowspan="4" :data-pos="`[[${pack.x},${pack.y}]]`">
                                      <a class="ui-ajax-call"
                                        ><img
                                          class="blockImage"
                                          :src="picture(one.art)"
                                          :alt="one.name"
                                          width="75"
                                          height="75"
                                      /></a>
                                    </td>
                                    <th colspan="2">
                                      {{ one.name
                                      }}<span class="icons-topright"
                                        ><span class="iffWrap" :data-entityuid="one.uid"
                                          ><img
                                            class="iffIcon"
                                            :title="one.mark"
                                            :alt="one.mark"
                                            :data-tone="tones[one.mark]" /><span
                                            class="iffSwitcher"
                                            style="display: none"
                                            ><span
                                              v-for="row in marks"
                                              :key="row[0]"
                                              class="iffSwitcherRow"
                                              ><img
                                                v-for="mark in row"
                                                :key="mark"
                                                class="changeIFF"
                                                :title="mark"
                                                :alt="mark"
                                                :data-entityuid="one.uid" /></span></span></span
                                        ><img v-if="one.state" :title="one.state" :alt="one.state"
                                      /></span>
                                    </th>
                                  </tr>
                                  <tr>
                                    <td align="left" width="100%">
                                      <a href="?view=Rules">{{ one.kind }}</a> at ({{ pack.x }},
                                      {{ pack.y }})<br />Range: {{ range(pack) }}
                                    </td>
                                    <td align="right">
                                      <input type="hidden" name="action" value="Scanner" />
                                      <a
                                        v-for="deed in one.deeds"
                                        :key="deed"
                                        :href="to('Ground Attack') + '&target=' + one.uid"
                                        :aria-label="deed"
                                        ><input type="button" :value="deed"
                                      /></a>
                                    </td>
                                  </tr>
                                  <tr>
                                    <td align="left" colspan="2">
                                      <template v-if="one.owner">Owner: {{ one.owner }}</template>
                                    </td>
                                  </tr>
                                  <tr>
                                    <td align="left" colspan="2">
                                      <component
                                        :is="bar.tag"
                                        v-for="bar in one.bars"
                                        :key="bar.prefix"
                                        ><component
                                          :is="'coloured-status-bar3'"
                                          :value="bar.now"
                                          :value-max="bar.max"
                                          :tooltip-prefix="bar.prefix"
                                          ><div class="csb3-flexbar">
                                            <div class="csb3-text-overlay">
                                              {{ bar.now }} / {{ bar.max }}
                                            </div>
                                          </div></component
                                        ></component
                                      >
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </template>
                      </tbody>
                    </table>
                  </template>
                </div>
                <div v-else-if="path.length" class="cockpit_card">
                  <div class="cockpit_card_header">Travelling</div>
                  You are walking to {{ path.at(-1)?.x }}, {{ path.at(-1)?.y }}. You will arrive in
                  <span
                    data-years="0"
                    data-days="0"
                    data-hours="0"
                    data-minutes="12"
                    data-seconds="40"
                    >12 Minutes 40 Seconds</span
                  ><br /><br />
                  You can stop traveling, you will remain at your current location.<br /><br />
                  <table class="tableheader">
                    <tbody>
                      <tr>
                        <th align="right">Cancel Travelling:</th>
                        <td>
                          <input type="submit" name="subaction" value="Abort" />
                          <input type="hidden" name="action" value="Travel" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-else class="cockpit_card">
                  <div class="cockpit_card_header">Ground Travel</div>
                  You can walk around the terrain square.<br /><br />
                  You can board ships or vehicles if you are standing next to them.<br /><br />
                  Moving to the border will allow you to move to adjacent city squares.<br /><br />
                  Click on the map or input the coordinates below to plot a route.<br /><br />
                  <table class="tableheader">
                    <tbody>
                      <tr>
                        <th align="right">Destination:</th>
                        <td>
                          <input
                            v-for="axis in ['X', 'Y']"
                            :id="'dest' + axis"
                            :key="axis"
                            type="number"
                            :name="'ground' + axis"
                            :aria-label="'Destination ' + axis"
                            min="0"
                            :max="side - 1"
                            step="1"
                            value="0"
                            style="width: 4em"
                            required
                          />
                        </td>
                      </tr>
                      <tr>
                        <td colspan="2" align="center">
                          <input type="submit" name="subaction" value="Go" />
                          <input type="hidden" name="action" value="Travel" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
    <div id="cockpitContextMenu">
      <div id="cockpit_map_click_handler" class="hidden">
        <div class="click_handler_title">0, 0</div>
        <div class="click_handler_entries"><div>Travel</div></div>
      </div>
    </div>
  </div>
</template>

<style>
.ground-fixture {
  padding: 8px 16px 24px;
  background: #002444;
  color: #dce8f5;
  font-size: 14px;
}

.ground-fixture a {
  color: #bcd8eb;
}

.ground-fixture :is(.hidden, .expandhidden) {
  display: none;
}
</style>
