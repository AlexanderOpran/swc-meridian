<script setup lang="ts">
// Markup of the real page with fictional events. The empty list is a guess.
import { computed, ref } from 'vue'
import { previewLink } from '../theme'
import {
  eventsFor,
  kinds,
  lastVisit,
  periods,
  picture,
  secondsOf,
  shortTimeOf,
  tabs,
  timeOf,
} from './messages-data'

const props = defineProps<{ scenario: string | null }>()
const demo = !location.pathname.includes('/native')
const link = (path: string) => (demo ? previewLink(path) : path)
const mode = new URLSearchParams(location.search).get('mode') ?? 'perso'
const combat = mode === 'combat'
// No menu of the fixture leads here, so the bar takes the name from the title, as it does in the game.
if (combat) document.title = '::Combat Events - Star Wars Combine::'
const all = eventsFor(props.scenario, mode)
const seen = `lastRead=${secondsOf(lastVisit(props.scenario))}`
const next = link(`?view=Events&mode=${mode}&${seen}&min=51&max=100`)
const period = ref(2)
const kind = ref(0)
const from = ref('1')
const to = ref('50')
/** Counts the requests that the real page would send, so a test can check there is one. */
const asked = ref<string[]>([])

const rows = computed(() => {
  const hours = periods.find(({ id }) => id === period.value)?.hours ?? Infinity
  const name = kinds.find(({ id }) => id === kind.value)?.name
  return all.filter(([ago, own]) => ago <= hours && (!name || own === name))
})
const kindOf = (name: string) => kinds.find((one) => one.name === name)?.id ?? 1
/** “[Farwater]” becomes a link and “*Aster Vale*” bold. */
const piecesOf = (text: string) =>
  text.split(/(\[[^\]]+\]|\*[^*]+\*)/u).map((piece) => ({
    text: piece.replace(/^[[*]|[\]*]$/gu, ''),
    link: piece.startsWith('['),
    strong: piece.startsWith('*'),
  }))

/** The real page opens the address in the option. This one only filters its list. */
function jump(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  asked.value.push(event.target.value)
  const query = new URLSearchParams(event.target.value)
  period.value = Number(query.get('dateRange') ?? period.value)
  kind.value = Number(query.get('intEventType') ?? kind.value)
}
</script>

<template>
  <div class="tablecell horizontal-menu" :data-asked="asked.length">
    <a
      v-for="tab in tabs"
      :key="tab.mode"
      :href="link(tab.mode === 'perso' ? '?view=Events' : `?view=Events&mode=${tab.mode}`)"
      >{{ tab.count }} {{ tab.name }}</a
    >
  </div>

  <div class="tableborder tableheader" style="display: flex; margin-bottom: 5px">
    <span style="flex: 1" class="clickable"
      ><template v-if="combat"
        ><a :href="link('?view=Events&mode=combat')"
          ><img alt="Events" title="Events" :src="picture(36, 0)" /></a
        ><a :href="link('?view=Reports&mode=combat')"
          ><img alt="Reports" title="Reports" :src="picture(36, 2)" /></a></template
      ><img id="export" v-bind="{ border: 0 }" alt="Export" title="Export" :src="picture(36, 1)"
    /></span>
    <!-- Only some lists are named here. -->
    <div>Showing {{ combat ? '' : 'Personal ' }}Events (1 - 50)</div>
    <span style="flex: 1; text-align: right">
      <select class="ui-url-jumplist" aria-label="Period" @change="jump">
        <option
          v-for="one in periods"
          :key="one.id"
          :value="`?dateRange=${one.id}&mode=${mode}&${seen}`"
          :selected="one.id === period"
        >
          {{ one.name }}
        </option>
      </select>
      <select class="ui-url-jumplist" aria-label="Filter" @change="jump">
        <option
          v-for="one in [{ id: 0, name: '-- No Filter --' }, ...kinds]"
          :key="one.id"
          :value="`?intEventType=${one.id}&mode=${mode}&${seen}&dateRange=${period}`"
          :selected="one.id === kind"
        >
          {{ one.name }}
        </option>
      </select>
    </span>
  </div>

  <div id="events_panel" class="tablecell events_panel">
    <div class="eventheader">
      <div class="eventicon"></div>
      <div class="eventindex"></div>
      <div class="eventdate desktop_only">Date</div>
      <div class="eventdateshort mobile_only">Date</div>
      <div class="eventtext">Event</div>
    </div>
    <div
      v-for="([ago, name, text, place], index) in rows"
      :key="index"
      class="eventmsg"
      :data-eventid="9400 - index"
    >
      <div class="eventicon"><img :src="picture(15, kindOf(name))" :title="name" alt="" /></div>
      <div class="eventindex">{{ index + 1 }}</div>
      <div class="eventdate desktop_only">{{ timeOf(ago) }}</div>
      <div class="eventdateshort mobile_only">{{ shortTimeOf(ago) }}</div>
      <div class="eventtext">
        <template v-for="(piece, at) in piecesOf(text)" :key="at"
          ><a v-if="piece.link" :href="link('?view=' + encodeURIComponent(piece.text))">{{
            piece.text
          }}</a><strong v-else-if="piece.strong">{{ piece.text }}</strong
          ><template v-else>{{ piece.text }}</template></template
        >
      </div>
      <div v-if="place" class="eventlocation">
        <template v-for="(spot, at) in place.split(', ')" :key="spot"
          >{{ at ? ', ' : '' }}<a :href="link('?view=Rules')">{{ spot }}</a></template
        >
      </div>
      <div class="eventpriv"></div>
    </div>
  </div>

  <form method="post" :data-asked="`${from}-${to}`" @submit.prevent="asked.push(`${from}-${to}`)">
    <table class="tableborder" width="100%">
      <tbody>
        <tr>
          <td class="tablecell"></td>
          <td class="tablecell" align="center">
            See Events
            <input v-model="from" type="text" name="min" size="3" aria-label="First" />
            -
            <input v-model="to" type="text" name="max" size="3" aria-label="Last" />
            <input type="submit" value="Go!" />
          </td>
          <td class="tablecell" align="right">
            <span v-if="rows.length >= 50" class="event_links"
              ><strong><a :href="next">[Next Page]</a></strong></span
            >
          </td>
        </tr>
      </tbody>
    </table>
  </form>

  <form class="js-download-dialog" method="post" @submit.prevent>
    <div id="divExport" class="tableheader" style="display: none">
      <h2>Export</h2>
      <label><input type="radio" name="format" value="XML" checked /> XML</label>
      <label><input type="radio" name="format" value="CSV" /> CSV</label>
      <input id="exportSubmit" type="submit" name="submit" value="Export" />
    </div>
    <input type="hidden" name="min" value="1" />
    <input type="hidden" name="max" value="50" />
  </form>
</template>

<style>
:is(.eventheader, .eventmsg) {
  display: flex;
  gap: 10px;
  padding: 4px;
  border-bottom: 1px solid #195069;
  color: #ccc;
  font-size: 12px;
}

.eventdateshort {
  display: none;
}

.eventtext {
  flex: 1;
}
</style>
