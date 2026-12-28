<script setup lang="ts">
// The markup follows one saved page of a small craft with two people aboard. A door that is shut,
// a craft underway and a crowd are guesses in the same pattern.
import { computed, onMounted, ref } from 'vue'
import { marks, picture, scene, type FictionalRoom, type Neighbor } from './location-data'

const props = defineProps<{ scenario: string | null }>()
const world = scene(props.scenario)
const at = ref(world.at)
const people = ref(world.people)
const abouts = ref<Record<number, string>>({})
const answer = ref('')
const tab = ref<'map' | 'desc' | 'edit'>('map')
const unfolded = ref(new Set<string>())
const pictures = { craft: picture(3), room: picture(5), person: picture(1), other: picture(4) }

const pitch = 54
const room = computed(() => world.rooms.find(({ id }) => id === at.value))
const about = computed(() => abouts.value[at.value] ?? room.value?.about ?? '')
const sides = ['east', 'north', 'south', 'west'] as const
const next = computed(() =>
  sides.flatMap((side) => {
    const door = room.value?.doors[side]
    return door ? [{ side, ...door }] : []
  }),
)
const goals = computed(() =>
  world.shortcuts.flatMap((id) => {
    const goal = world.rooms.find((one) => one.id === id)
    return goal && id !== at.value ? [goal] : []
  }),
)
const isNear = (one: FictionalRoom) => next.value.some(({ to }) => to === one.id)
const extent = (axis: 'column' | 'row') =>
  Math.max(...world.rooms.map((one) => one[axis])) * pitch + 134 + 'px'

const spot = (one: FictionalRoom) => ({
  top: `${42 + one.row * pitch}px`,
  left: `${83 + one.column * pitch}px`,
  height: '50px',
  width: '50px',
})
function go(id: number) {
  // The party walks along.
  const leader = people.value[0]
  people.value = people.value.map((one) =>
    leader && one.at === at.value && [one.name, one.owner].includes(leader.name)
      ? Object.assign({}, one, { at: id })
      : one,
  )
  at.value = id
  tab.value = 'map'
  answer.value = ''
}

const lists = computed(() => {
  const guests = people.value
  const here = guests.filter((person) => person.at === at.value)
  const crew = here.filter(({ owner }) => owner === people.value[0]?.name).length
  const name = here[0]?.name ?? ''
  return [
    {
      id: 'entity',
      title: 'Visible on this entity',
      groups: guests.length
        ? [{ id: 'guests', name: `Passengers (${guests.length}/${world.seats})`, list: guests }]
        : [],
      kicks: true,
    },
    {
      id: 'room',
      title: 'Visible in this room',
      groups: here.length
        ? [
            {
              id: 'party',
              name: `${name}'s party (${here.length - crew} Character, ${crew} NPC)`,
              list: here,
            },
          ]
        : [],
      kicks: false,
    },
  ]
})
function fold(name: string) {
  const open = new Set(unfolded.value)
  if (!open.delete(name)) open.add(name)
  unfolded.value = open
}
function setMark(uid: string | undefined, mark: string) {
  people.value = people.value.map((one) =>
    one.uid === uid ? Object.assign({}, one, { mark }) : one,
  )
}

// The game listens around its rooms, marks and lists as well.
const page = ref<HTMLElement>()
onMounted(() =>
  page.value?.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return
    const step = target.closest<HTMLElement>('.ui-auto-room-movement')
    const mark = target.closest<HTMLElement>('.changeIFF')
    const header = target.closest('.visionSummaryHeader .clickable')?.closest('tr')
    if (step) go(Number(step.dataset.destRoom))
    else if (mark) setMark(mark.dataset.entityuid, mark.title)
    else if (header) fold(header.querySelector('th')?.textContent?.trim() ?? '')
  }),
)

function kick(person: Neighbor) {
  people.value = people.value.filter((one) => one !== person)
  answer.value = `${person.name} has left your ship.`
}
const editor = ref<HTMLTextAreaElement>()
function save() {
  abouts.value = { ...abouts.value, [at.value]: editor.value?.value ?? '' }
  tab.value = 'desc'
}
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="answer" class="flash-msg flash-green">{{ answer }}</div>
  </div>
  <div ref="page" class="cockpit_layout location-fixture">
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
            <a
              v-for="goal in goals"
              :key="goal.id"
              class="ui-auto-room-movement"
              :data-dest-room="goal.id"
              data-garrison=""
              :data-current-container="at"
              :aria-label="'Move to ' + goal.use"
              ><input type="button" :value="'Move to ' + goal.use"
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
              <a href="?view=Locks" title="Lock or unlock doors." aria-label="Locks"
                ><input type="button" value="Locks"
              /></a>
            </div>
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
          <table class="fitout_info_container">
            <tbody>
              <tr>
                <th>Armour:</th>
                <td>4</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div id="cockpit_party_info" class="tableheader">
          <img title="Party Size" alt="Party Size" /> {{ world.party }}
        </div>
        <div id="subviews" class="cockpit_subviews tableheader">
          <a href="?view=Cockpit" aria-label="Ship Controls"
            ><input type="button" value="Ship Controls"
          /></a>
          <div v-if="world.underway">{{ world.underway }}</div>
          <div class="move_to">
            <div class="move_to_header">Move To Room:</div>
            <div class="move_to_links">
              <a
                v-for="goal in goals"
                :key="goal.id"
                class="ui-auto-room-movement"
                :data-dest-room="goal.id"
                data-garrison=""
                :data-current-container="at"
                :aria-label="goal.use"
                ><input type="button" :value="goal.use"
              /></a>
            </div>
          </div>
        </div>
      </div>
      <div class="cockpit_main_data responsive">
        <form id="pv_form" method="post" @submit.prevent>
          <div id="marshalArea">
            <div class="cockpit_twin_pane">
              <div class="cockpit_twin_left" style="order: 1">
                <div id="room_map" class="cockpit_room_map tableheader">
                  <div class="room_map_buttons">
                    <input
                      type="button"
                      class="switcher_room_map"
                      value="Room Map"
                      @click="tab = 'map'"
                    />
                    <input
                      type="button"
                      class="switcher_room_description"
                      value="Description"
                      @click="tab = 'desc'"
                    />
                  </div>
                  <div id="tab_map" class="room_map_tab" :class="{ hidden: tab !== 'map' }">
                    <div>
                      <div
                        class="roommap"
                        :style="{ width: extent('column'), height: extent('row') }"
                      >
                        <div class="roommapfloor">{{ world.floor }}</div>
                        <div
                          v-for="one in world.rooms"
                          :id="'room_' + one.id"
                          :key="one.id"
                          class="room"
                          :style="spot(one)"
                        >
                          <img class="floorimg roomimg" alt="Room" />
                          <img v-if="one.use" class="roomtypeoverlay" :alt="one.use + ' Overlay'" />
                          <template v-for="side in sides" :key="side">
                            <img
                              v-if="one.doors[side]"
                              class="door"
                              :class="side"
                              alt="Door"
                              :src="`data:image/gif,${side === 'east' || side === 'west' ? 'h' : 'v'}${one.doors[side]?.open ? 'Open' : 'Closed'}Door.gif`"
                            />
                          </template>
                          <img v-if="one.id === at" class="you_are_here" alt="You Are Here" />
                          <div
                            v-else
                            class="clickable ui-auto-room-movement"
                            :class="
                              isNear(one)
                                ? ['roomoverlay', 'clickable_room_' + one.id]
                                : 'subtleroomoverlay'
                            "
                            :data-dest-room="one.id"
                            data-garrison=""
                            :data-current-container="at"
                            :data-instant="isNear(one) ? '1' : undefined"
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div id="tab_desc" class="room_map_tab" :class="{ hidden: tab !== 'desc' }">
                    <div class="room_map_description">{{ about || 'No description set.' }}</div>
                    <input
                      type="button"
                      class="switcher_edit_room_description"
                      value="Edit"
                      @click="tab = 'edit'"
                    />
                  </div>
                  <div id="tab_edit_desc" class="room_map_tab" :class="{ hidden: tab !== 'edit' }">
                    <label
                      >Name <input type="text" name="name" maxlength="32" :value="room?.name"
                    /></label>
                    <textarea
                      ref="editor"
                      name="description"
                      aria-label="Description"
                      :value="about"
                    ></textarea>
                    <input type="button" value="Save Room Description" @click="save" />
                  </div>
                  <div class="room_map_container_entity">
                    <div>
                      <a href="?view=Inventory&amp;id=2:55"
                        ><img :src="pictures.craft" :alt="world.craft" width="100" height="100"
                      /></a>
                    </div>
                    <div>
                      <img
                        :src="pictures.room"
                        :alt="room?.name"
                        width="100"
                        height="100"
                      /><br /><strong>{{ room?.name }}</strong>
                    </div>
                    <div id="room_map_compass">
                      <div id="room_map_spinner" style="display: none"></div>
                      <a
                        v-for="{ side, to } in next"
                        :key="side"
                        class="compass ui-auto-room-movement"
                        :class="'compass_' + side"
                        :data-dest-room="to"
                        data-garrison=""
                        :data-current-container="at"
                        data-instant="1"
                        >{{ { north: '▲', east: '▶', south: '▼', west: '◀' }[side] }}</a
                      >
                      <a class="compass_center" href="?view=Cockpit">C</a>
                    </div>
                  </div>
                </div>
              </div>
              <div class="cockpit_twin_right">
                <div id="vision_summary" class="vision_summary">
                  <template v-for="list in lists" :key="list.id">
                    <div class="tableheader" style="text-align: center">
                      <strong>{{ list.title }}</strong>
                    </div>
                    <table v-if="list.groups.length" width="100%">
                      <tbody>
                        <template v-for="group in list.groups" :key="group.id">
                          <tr class="visionSummaryHeader tableheader">
                            <td class="clickable">
                              {{ unfolded.has(group.name) ? '-' : '+' }}
                            </td>
                            <td><img title="Squad" alt="Squad" /></td>
                            <th>{{ group.name }}</th>
                          </tr>
                          <tr
                            v-for="(person, index) in group.list"
                            :key="person.uid"
                            class="visionSummary"
                            :class="{ hidden: !unfolded.has(group.name) }"
                          >
                            <td
                              :id="`vsb_${group.id}_${index}`"
                              colspan="3"
                              :class="index % 2 ? 'tablecell' : 'tablehighlight'"
                            >
                              <table width="100%">
                                <tbody>
                                  <tr>
                                    <td rowspan="4" :data-pos="index">
                                      <a class="ui-ajax-call" data-ajax-method="showFitout"
                                        ><img
                                          class="blockImage"
                                          :src="person.page ? pictures.person : pictures.other"
                                          :alt="person.name"
                                          width="75"
                                          height="75"
                                      /></a>
                                    </td>
                                    <th colspan="2">
                                      <a
                                        v-if="person.page"
                                        :href="'?view=Inventory&id=' + person.uid"
                                        >{{ person.name }}</a
                                      >
                                      <template v-else>{{ person.name }}</template>
                                      <span class="icons-topright"
                                        ><span class="iffWrap" :data-entityuid="person.uid"
                                          ><img
                                            class="iffIcon"
                                            :title="person.mark"
                                            :alt="person.mark" /><span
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
                                                :data-entityuid="person.uid" /></span></span></span
                                      ></span>
                                    </th>
                                  </tr>
                                  <tr>
                                    <td align="left" width="100%">
                                      <a href="?view=Rules">{{ person.race }}</a>{{ ' '
                                      }}<a v-if="person.job" href="?view=Rules">{{ person.job }}</a
                                      ><br />Range: 0
                                    </td>
                                    <td align="right">
                                      <input type="hidden" name="action" value="Scanner" />
                                      <a
                                        v-if="person.talks"
                                        :href="'?view=Room Travel&action=Speech&uid=' + person.uid"
                                        aria-label="Talk"
                                        ><input type="button" value="Talk" /></a
                                      ><input
                                        v-if="list.kicks && person.guest"
                                        type="submit"
                                        :name="'subaction_' + person.uid"
                                        value="Kick Passenger"
                                        @click="kick(person)"
                                      />
                                    </td>
                                  </tr>
                                  <tr>
                                    <td align="left" colspan="2">
                                      <template v-if="person.owner"
                                        >Owner:
                                        <a href="?view=Character">{{ person.owner }}</a></template
                                      >
                                    </td>
                                  </tr>
                                  <tr>
                                    <td align="left" colspan="2">
                                      <component
                                        :is="'hp-bar3'"
                                        v-for="bar in person.bars"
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
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style>
.location-fixture {
  padding: 8px 16px 24px;
  background: #002444;
  color: #dce8f5;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.location-fixture a {
  color: #bcd8eb;
}

.location-fixture :is(.hidden, .expandhidden) {
  display: none;
}

.roommap {
  position: relative;
  background: #000;
}

.roommap .room {
  position: absolute;
  overflow: hidden;
  background: #7f8a90;
}

.roommap .room > .clickable {
  position: absolute;
  inset: 0;
  cursor: pointer;
}

.roommap .roomoverlay {
  outline: 2px solid #68a8e0;
  outline-offset: -2px;
}

.roommap .door {
  display: none;
}
</style>
