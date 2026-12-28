<script setup lang="ts">
// The fields are plain ones, as on the page. The scripts of the page were never seen at work: that
// a list fills in its coordinates, and that a kind of travel hides two lines, comes from its markup.
import { computed, nextTick, onMounted, ref } from 'vue'
import {
  aster,
  farwater,
  here,
  pictures,
  reach,
  reachEdge,
  sectors,
  terrain,
  town,
  type System,
  type World,
} from './cockpit-data'
import GroundBoard from './GroundBoard.vue'
import { place as ground } from './ground-data'

const props = defineProps<{ scenario: string | null }>()
const emit = defineEmits<{
  set: [goal: { place: string; square: string }]
  refuse: [text: string]
}>()

const form = ref<HTMLFormElement>()
const field = props.scenario === 'ground' ? ground('walking') : null
const usual = props.scenario === 'space' ? '2' : field ? '0' : '1'
const travel = ref(usual)
const systems = ref<System[]>(reach.systems)
const worlds = ref<World[]>(aster.worlds)
const map = ref({
  title: field ? `Meadow Terrain at ${here.x}, ${here.y}` : 'Planet: ' + farwater.name,
  size: farwater.size,
})
const square = 25
const px = (count: number) => `${count * square}px`
const seat = (x: number, y: number, width = 1) => ({
  position: 'absolute' as const,
  left: px(x),
  top: px(y),
  width: px(width),
  height: px(1),
})
const grounded = computed(() => map.value.title.startsWith('Meadow'))
const readable = computed(() => map.value.title.startsWith('Planet'))
const home = computed(() => map.value.title.endsWith(': ' + farwater.name))

function put(values: Readonly<Record<string, string | undefined>>) {
  for (const [name, value] of Object.entries(values)) {
    const field = form.value?.elements.namedItem(name)
    if (field instanceof HTMLInputElement && value !== undefined) field.value = value
  }
}
const chosen = (event: Event) =>
  event.target instanceof HTMLSelectElement ? event.target.selectedOptions[0] : undefined

function pickSector(event: Event) {
  const id = Number(chosen(event)?.value)
  systems.value = sectors.find((sector) => sector.id === id)?.systems ?? []
  worlds.value = []
}
function pickSystem(event: Event) {
  const option = chosen(event)
  worlds.value = systems.value.find(({ id }) => String(id) === option?.value)?.worlds ?? []
  put({ galX: option?.dataset.galx, galY: option?.dataset.galy })
}
function pickPlanet(event: Event) {
  const { galx, galy, sysx, sysy } = chosen(event)?.dataset ?? {}
  put({ galX: galx, galY: galy, sysX: sysx, sysY: sysy })
}
const world = () => {
  const list = form.value?.querySelector<HTMLSelectElement>('#planetSelector')
  return worlds.value.find(({ id }) => String(id) === list?.value)
}
function show(level: string) {
  const place = world() ?? farwater
  map.value =
    level === 'Planet'
      ? { title: 'Planet: ' + place.name, size: place.size }
      : { title: `${level}: ${level === 'Surface' ? place.name : reach.name}`, size: 20 }
}
// The words in front of the lists are no buttons. The page listens to them by script.
onMounted(() => {
  for (const level of ['Galaxy', 'Sector', 'System', 'Planet', 'Surface'])
    form.value?.querySelector(`#${level.toLowerCase()}Refresh`)?.addEventListener('click', () => {
      show(level)
    })
})
async function reset() {
  travel.value = usual
  systems.value = reach.systems
  worlds.value = aster.worlds
  await nextTick()
}
function submit() {
  const sent = new FormData(form.value)
  const text = (name: string) => {
    const value = sent.get(name)
    return typeof value === 'string' ? value : ''
  }
  const place = world()
  const [x, y] = [text('surfX'), text('surfY')]
  if (!text('galX') || !text('galY')) return emit('refuse', 'Your ship needs a system to go to.')
  if (travel.value !== '2' && place && Math.max(Number(x), Number(y)) >= place.size)
    return emit('refuse', `${place.name} has no square ${x}, ${y}.`)
  if (travel.value === '0')
    return emit('set', { place: '', square: `(${text('groundX')}, ${text('groundY')})` })
  emit('set', {
    place: place?.name ?? `System ${text('galX')}, ${text('galY')}`,
    square: travel.value === '2' ? `(${text('sysX')}, ${text('sysY')})` : `(${x}, ${y})`,
  })
}
</script>

<template>
  <div class="cockpit_twin_pane">
    <div id="map_resizable_region" class="cockpit_twin_left" style="order: -1">
      <div>
        <h2 class="fancy">{{ map.title }}</h2>
        <GroundBoard
          v-if="field && grounded"
          :world="field"
          :here="field.here"
          :path="field.path ?? []"
        />
        <div
          v-else
          class="drawmap not-selectable has-map-size-cog margin_auto"
          :style="{ width: px(map.size), height: px(map.size), position: 'relative' }"
          :data-fullsize="map.size * square"
          :data-squaresize="square"
          data-layer="1"
        >
          <template v-if="readable">
            <div class="drawMapTerrain">
              <div
                v-for="patch in terrain(map.size)"
                :key="`${patch.x} ${patch.y}`"
                :style="{
                  ...seat(patch.x, patch.y, patch.width),
                  backgroundImage: `url(${patch.picture})`,
                  backgroundSize: '25px 25px',
                  zIndex: 3,
                }"
              ></div>
            </div>
            <template v-if="home">
              <div class="drawMapCities">
                <div
                  :style="{
                    ...seat(town.x, town.y),
                    backgroundImage: `url(${pictures.town})`,
                    zIndex: 5,
                  }"
                ></div>
              </div>
              <div class="drawMapShields"></div>
              <div class="drawMapScannerIcons">
                <div
                  :style="{
                    ...seat(here.x, here.y),
                    backgroundImage: `url(${pictures.craft})`,
                    zIndex: 12,
                  }"
                ></div>
              </div>
              <div class="drawMapSensors">
                <div class="semitrans fogSemiTrans hidden" :style="seat(0, 0, 10)"></div>
                <svg class="sensorSemiTrans" width="250" height="250" style="position: absolute">
                  <path :d="reachEdge" fill="none" stroke="#fff" />
                </svg>
              </div>
              <div
                class="drawMapTargetHalo"
                :style="{
                  ...seat(here.x, here.y),
                  backgroundImage: `url(${pictures.target})`,
                  zIndex: 15,
                }"
              ></div>
            </template>
          </template>
          <div id="mapOverlay_1" style="position: absolute; z-index: 50"></div>
          <a class="map-size-cog" title="Change map size" aria-label="Change map size"></a>
        </div>
      </div>
    </div>
    <div class="cockpit_twin_right">
      <div class="margin_auto">
        <div class="cockpit_card">
          <div class="cockpit_card_header">
            Plan Directed Travel
            <div style="position: absolute; top: 0; right: 0">
              <span id="travel_planner_spinner"></span>
            </div>
          </div>
          <form
            ref="form"
            action="directed.php"
            method="post"
            @submit.prevent="submit"
            @reset="reset"
          >
            <div style="margin-left: 10px">
              <strong>Destination:</strong><br />
              <select id="travelClass" v-model="travel" name="travelClass">
                <option value="2">Space</option>
                <option value="1">Atmosphere</option>
                <option value="0">Ground</option></select
              ><br /><br />
            </div>
            <div style="margin-left: 10px">
              <strong>Select Sector:</strong> (<span id="galaxyRefresh" class="link underlined"
                >View Galaxy</span
              >
              or
              <span id="sectorRefresh" class="link underlined">View Sector</span>)<br />
              <select id="sectorSelector" @change="pickSector">
                <option value="">-- Sector --</option>
                <option
                  v-for="sector in sectors"
                  :key="sector.id"
                  :value="sector.id"
                  :selected="sector.id === reach.id"
                >
                  {{ sector.name }}
                </option></select
              ><br /><br />
            </div>
            <div style="margin-left: 10px">
              <strong>System:</strong>
              <span id="systemRefresh" class="link underlined">(View System)</span><br />
              <input id="galX" type="number" name="galX" min="-500" max="500" step="1" value="4" />
              <input
                id="galY"
                type="number"
                name="galY"
                min="-500"
                max="500"
                step="1"
                value="-120"
              />
              or
              <select id="systemSelector" @change="pickSystem">
                <option>-- System --</option>
                <option
                  v-for="system in systems"
                  :key="system.id"
                  :value="system.id"
                  :data-galx="system.x"
                  :data-galy="system.y"
                  :selected="system.id === aster.id"
                >
                  {{ system.name }}
                </option></select
              ><br /><br />
            </div>
            <div style="margin-left: 10px">
              <strong>Planet / System Position:</strong>
              <span id="planetRefresh" class="link underlined">(View Planet)</span><br />
              <input id="sysX" type="number" name="sysX" min="0" max="19" step="1" value="7" />
              <input id="sysY" type="number" name="sysY" min="0" max="19" step="1" value="9" />
              or
              <select id="planetSelector" @change="pickPlanet">
                <option>-- Planet --</option>
                <option
                  v-for="place in worlds"
                  :key="place.id"
                  :value="place.id"
                  :data-galx="systems.find(({ worlds: list }) => list.includes(place))?.x"
                  :data-galy="systems.find(({ worlds: list }) => list.includes(place))?.y"
                  :data-sysx="place.x"
                  :data-sysy="place.y"
                  :selected="place.id === farwater.id"
                >
                  {{ place.name }}
                </option></select
              ><br /><br />
            </div>
            <div
              class="hidden_space"
              :style="{ marginLeft: '10px', display: travel === '2' ? 'none' : '' }"
            >
              <strong>Planet Surface: </strong>
              <span id="surfaceRefresh" class="link underlined">(View Surface)</span><br />
              <input
                id="surfX"
                type="number"
                name="surfX"
                min="0"
                max="30"
                step="1"
                :value="here.x"
              />
              <input
                id="surfY"
                type="number"
                name="surfY"
                min="0"
                max="30"
                step="1"
                :value="here.y"
              />
              <br /><br />
            </div>
            <div
              class="hidden_atmos"
              :style="{ marginLeft: '10px', display: travel === '0' ? '' : 'none' }"
            >
              <strong>Ground Position:</strong><br />
              <input
                id="groundX"
                type="number"
                name="groundX"
                min="0"
                max="21"
                step="1"
                :value="field?.here.x ?? 0"
              />
              <input
                id="groundY"
                type="number"
                name="groundY"
                min="0"
                max="21"
                step="1"
                :value="field?.here.y ?? 0"
              />
              <br /><br />
            </div>
            <component :is="'center'">
              <input type="submit" name="save" value="Set Destination" />
              <input id="planner_reset" type="reset" value="Reset" />
            </component>
          </form>
        </div>
        <div class="cockpit_card">
          <div class="cockpit_card_header">Hyperspace Exit Stasis</div>
          <div style="margin-left: 10px">
            <select class="ui-ajax-selectbox" aria-label="Hyperspace Exit Stasis">
              <option value="0">Exit Hyperspace on Arrival</option>
              <option value="1">Hold in Hyperspace</option>
            </select>
            <p class="padded">
              Wait in hyperspace at the end of every jump until you leave it yourself. This counts
              for each ship of your party.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
