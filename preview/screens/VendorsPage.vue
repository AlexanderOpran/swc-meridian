<script setup lang="ts">
// A page without a screen of Meridian, put together from the parts that the game uses on many
// pages: tabs, panels, a list, a form and an answer. The words and the numbers are invented.
import { ref } from 'vue'
import { previewLink } from '../theme'
import { picture } from './character-data'

defineProps<{ scenario: string | null }>()
const demo = !location.pathname.includes('/native')
const link = (query: string) => (demo ? previewLink(query) : query)
const answer = ref('')
const stalls = [
  { name: 'Pier Nine Outfitters', place: 'Ember Quay', keeper: 'Oren Pike', stock: 38, room: 60 },
  { name: 'The Low Lantern', place: 'Farwater', keeper: 'Mira Fen', stock: 7, room: 40 },
  { name: 'Survey Surplus', place: 'Silver Thread', keeper: 'Nobody', stock: 0, room: 25 },
]
const color = (share: number) => (share > 0.4 ? 'green' : share > 0 ? '#c84600' : '#960000')
</script>

<template>
  <div id="flashmsgArea">
    <div v-if="answer" class="flash-msg flash-green">{{ answer }}</div>
  </div>
  <div class="tablecell horizontal-menu">
    <a :href="link('?view=Public+Vendors')">Public Vendors</a>
    <a :href="link('?view=Vendors')">Manage Vendors</a>
  </div>
  <div class="tablecell">
    <h2 class="fancy">Your Vendors</h2>
    <p class="padded">
      A vendor sells your goods while you are away. See the
      <a :href="link('?view=Rules')">trading rules</a> before you open one.
    </p>
    <table class="inventory_list_table" width="100%" cellspacing="0">
      <tbody>
        <tr class="header">
          <td>Select</td>
          <td>Vendor</td>
          <td>Location</td>
          <td>Keeper</td>
          <td>Stock</td>
        </tr>
        <tr v-for="(stall, index) in stalls" :key="stall.name" :class="index % 2 ? 'even' : 'odd'">
          <td><input type="checkbox" name="stall[]" :aria-label="stall.name" /></td>
          <td>
            <img :src="picture(40, index)" width="40" height="40" alt="" />
            <b>{{ stall.name }}</b>
          </td>
          <td>
            <a :href="link('?view=' + encodeURIComponent(stall.place))">{{ stall.place }}</a>
          </td>
          <td :class="{ warning: stall.keeper === 'Nobody' }">{{ stall.keeper }}</td>
          <td>
            <component :is="'coloured-status-bar3'">
              <div class="csb3-flexbar">
                <div class="csb3-bararea">
                  <div
                    class="csb3-bar"
                    :style="{
                      width: (100 * stall.stock) / stall.room + '%',
                      background: color(stall.stock / stall.room),
                    }"
                  ></div>
                  <div class="csb3-text-overlay">{{ stall.stock }} / {{ stall.room }}</div>
                </div>
              </div>
            </component>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <form class="tablecell" @submit.prevent="answer = 'Your new vendor is open for business.'">
    <h2 class="fancy">Open a Vendor</h2>
    <div class="padded">
      <p>
        <label>Name <input type="text" name="name" value="Harbor Goods" /></label>
        <label
          >Place
          <select name="place">
            <option>Ember Quay</option>
            <option>Farwater</option>
          </select></label
        >
      </p>
      <p>
        <label><input type="radio" name="who" checked /> Sell to everybody</label>
        <label><input type="radio" name="who" /> Sell to friends only</label>
        <label><input type="checkbox" name="news" checked /> Tell me about each sale</label>
      </p>
      <p class="caution">The fee is taken from your account at once.</p>
      <input type="submit" value="Open Vendor" />
    </div>
  </form>
</template>

<style scoped>
/* The game's own look, reduced to what this page needs. */
.tablecell {
  border: 1px solid #195069;
  background: #003750;
  color: #ccc;
  font-size: 12px;
}

.tablecell h2.fancy {
  min-height: 28px;
  margin: 0;
  padding: 8px 5px;
  background: #002d46;
  font-size: 17px;
}

.horizontal-menu a {
  display: inline-block;
}

.padded {
  padding: 5px;
}

.padded label {
  margin-inline-end: 16px;
}

/* stylelint-disable selector-class-pattern -- the game's class names */
.inventory_list_table td {
  padding: 3px;
  border: 1px solid #195069;
  text-align: start;
}

.inventory_list_table img {
  margin-inline-end: 8px;
  vertical-align: middle;
}
/* stylelint-enable selector-class-pattern */

coloured-status-bar3 {
  display: block;
  width: 140px;
  height: 16px;
}

.csb3-flexbar {
  display: flex;
  width: 100%;
  height: 100%;
}

.csb3-bararea {
  position: relative;
  flex: 1;
  box-sizing: border-box;
  border: 1px solid #333;
}

.csb3-bar {
  position: absolute;
  height: 100%;
}

.csb3-text-overlay {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #fff;
  font-size: 10px;
}

.flash-msg {
  width: 80%;
  margin: 10px auto;
  padding: 5px;
  border: 1px solid #4f8a10;
  background: #dff2bf;
  color: #4f8a10;
}
</style>
