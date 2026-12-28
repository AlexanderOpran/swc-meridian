<script setup lang="ts">
// The markup follows one saved page, which had a single NPC with gear in seven places. All names
// and numbers are invented.
import { illustration } from '../equipment'
import { previewLink } from '../theme'
import { picture } from './character-data'
import { duals, kilograms, places, room } from './equipment-data'

const props = defineProps<{ scenario: string | null }>()
// No menu leads here, so the bar takes the name from the title, as it does in the game.
document.title = '::NPC Control - Star Wars Combine::'
const demo = !location.pathname.includes('/native')
const link = (query: string) => (demo ? previewLink(query) : query)

interface Hand {
  id: string
  name: string
  race: string
  job: string
  woman?: boolean
  gear: Readonly<Record<string, string>>
  kg: number
  maxKg: number
  liters: number
  maxM3: number
  armour: number
}
/** What the placeholders show: something that suits the place. */
const arts: Readonly<Record<number, Parameters<typeof illustration>[0]>> = {
  1: 'respirator',
  2: 'carryCase',
  4: 'carryCase',
  8: 'gauntlet',
  16: 'scanner',
  32: 'carryCase',
  64: 'respirator',
  8192: 'gauntlet',
}
const guard = {
  Head: 'Field Helmet',
  Chest: 'Plate Vest',
  Primary: 'Dock Carbine',
  Secondary: 'Flare Pistol',
  Belt: 'Tool Belt',
  'Utility #1': 'Survey Scanner',
  'Utility #2': 'Field Dressing',
}
const crew: Hand[] = [
  {
    id: '5120',
    name: 'Rusk Adair',
    race: 'Human',
    job: 'Rifleman',
    gear: guard,
    kg: 22.8,
    maxKg: 70,
    liters: 660,
    maxM3: 7.5,
    armour: 12,
  },
  {
    id: '5121',
    name: 'Nessa Brandt',
    race: 'Human',
    job: 'Medic',
    woman: true,
    gear: {
      Back: 'Field Pack',
      Chest: 'Work Vest',
      Belt: 'Tool Belt',
      'Lower Body': 'Padded Trousers',
      'Utility #1': 'Field Dressing',
      'Utility #2': 'Burn Gel',
    },
    kg: 14.2,
    maxKg: 50,
    liters: 1840,
    maxM3: 6,
    armour: 5,
  },
  {
    id: '5122',
    name: 'Tamsin Roe',
    race: 'Human',
    job: 'Scout',
    woman: true,
    gear: {
      Head: 'Field Helmet',
      Cloak: 'Anchor Cloak',
      Primary: 'Survey Lance',
      Secondary: 'Work Gauntlet',
      'Lower Body': 'Padded Trousers',
    },
    kg: 11.6,
    maxKg: 45,
    liters: 420,
    maxM3: 5.5,
    armour: 7,
  },
  {
    id: '5123',
    name: 'Teo Lindqvist',
    race: 'Human',
    job: 'Surveyor',
    gear: {},
    kg: 0,
    maxKg: 60,
    liters: 0,
    maxM3: 7,
    armour: 0,
  },
]
const amounts: Readonly<Record<string, number>> = { empty: 0, one: 1 }
const shown = crew.slice(0, amounts[props.scenario ?? ''])
const spot = ({ left, top }: { left: number; top: number }) => ({
  position: 'absolute' as const,
  top: top + 'px',
  left: left + 'px',
})
const bars = ({ kg, maxKg, liters, maxM3 }: Hand) => [
  { label: 'Weight:', text: `${kilograms(kg)} / ${kilograms(maxKg)}`, value: kg, max: maxKg },
  {
    label: 'Volume:',
    text: `${room(liters / 1000)} / ${maxM3} m³`,
    value: liters / 1000,
    max: maxM3,
  },
]
/** The game names its portraits by gender. */
const face = (hand: Hand, index: number) =>
  picture(200, index + 1) + (hand.woman ? '#npc_f1' : '#npc_m1')
</script>

<template>
  <div id="flashmsgArea"></div>
  <div class="tablecell horizontal-menu">
    <a :href="link('?view=NPC Control')">NPC Equipment</a>
    <a :href="link('?view=NPC Fitouts')">NPC Fitouts</a>
    <a :href="link('?view=NPC Training')">NPC Training</a>
  </div>
  <div class="tablecell">
    <div id="mainView">
      <h2 class="fancy">NPCs In Your Party</h2>
      <div class="centered_item_boxes">
        <template v-if="!shown.length">There are no NPCs in your party.</template>
        <div
          v-for="(hand, index) in shown"
          :key="hand.id"
          :data-uid="'10:' + hand.id"
          class="partyable_box tableheader searchable_box item_box type_10"
          style="margin: 5px; width: 300px"
        >
          <table width="100%" style="padding: 5px">
            <tbody>
              <tr>
                <td width="60" align="center">
                  <a :href="link('?view=Equipment')">
                    <img
                      :src="face(hand, index)"
                      class="blockImage"
                      width="100"
                      height="100"
                      :alt="hand.name"
                      :title="hand.name"
                    />
                  </a>
                </td>
                <td>
                  <p>
                    <b><a :href="link('?view=Equipment')">{{ hand.name }}</a></b
                    ><br />
                    <a :href="link('?view=Rules')">{{ hand.race }}</a> {{ hand.job }}<br /><br />
                    <a :href="link('?view=Equipment')">Manage NPC Items</a><br />
                    <a :href="link('?view=Character')">View skills</a><br />
                    <a :href="link('?entityType=NPCs')">View in inventory</a>
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
          <div class="npc_fitout_container">
            <a :href="link('?view=Equipment')">{{ ' ' }}</a>
            <div>
              <a :href="link('?view=Equipment')">
                <div class="fitout_container" style="position: relative; height: 305px">
                  <div class="fitout_background"></div>
                  <template v-for="place in places" :key="place.code">
                    <div
                      v-if="hand.gear[place.name]"
                      class="item_slot_container"
                      :style="spot(place)"
                    >
                      <img
                        :src="illustration(arts[place.code] ?? 'beacon')"
                        :title="`${place.name} - ${hand.gear[place.name]}`"
                        :alt="`${place.name} - ${hand.gear[place.name]}`"
                        width="50"
                        class="slot item_slot"
                      />
                    </div>
                    <template v-else>
                      <img
                        v-if="duals.includes(place.code)"
                        alt=""
                        class="item_lock item_slot"
                        title="Main weapon is not dual wielded"
                        :style="spot(place)"
                      />
                      <img alt="" class="slot empty_slot" :style="spot(place)" />
                      <img alt="" class="slot slot_frame" :style="spot(place)" />
                      <div
                        :id="'open_slot_' + place.code"
                        class="slot item_slot"
                        :style="spot(place)"
                        :title="`${place.name} - ${duals.includes(place.code) ? 'Locked' : 'Empty'}`"
                      ></div>
                    </template>
                  </template>
                </div>
                <table class="fitout_info_container">
                  <tbody>
                    <tr v-for="bar in bars(hand)" :key="bar.label">
                      <th align="left">{{ bar.label }}</th>
                      <td align="left">
                        <component
                          :is="'coloured-status-bar3'"
                          :title="bar.text"
                          :value="bar.value"
                          :value-max="bar.max"
                          inverted="1"
                          ><div :title="bar.text">{{ bar.text }}</div></component
                        >
                      </td>
                    </tr>
                    <tr>
                      <th align="left">Armour:</th>
                      <td align="left">{{ hand.armour }}</td>
                    </tr>
                  </tbody>
                </table>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
