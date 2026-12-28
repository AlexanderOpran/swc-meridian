<script setup lang="ts">
// Letters as other players write them: with pictures, colors, tables and links to elsewhere.
import { picture, type Letter } from './messages-data'

defineProps<{ letter: Letter; link: (query: string) => string }>()
const lines = (text: string) => text.split('\n')
</script>

<template>
  <div
    v-if="letter.body === 'poster'"
    style="
      padding: 18px;
      border: 3px solid #b98a3c;
      background-color: #24303a;
      color: #c4ccd2;
      text-align: center;
    "
  >
    <br />
    <div style="text-align: center">
      <br /><img :src="picture(200, 0)" alt="Crest" width="200" /><br />
    </div>
    <br /><br />
    <p style="color: #b98a3c; font-size: 1.4em"><b>THE BELLSHORE TRUST IS LOOKING FOR PILOTS</b></p>
    <br />
    <p>
      We carry grain, glass and people between eleven harbors. We need a <b>second pilot</b> who can
      read a chart and keep a promise.
    </p>
    <br />
    <div style="border-left: 5px solid #b98a3c">
      <br />
      <p style="font-style: italic">The tide does not wait. We do.</p>
      <br />
    </div>
    <br />
    <hr style="border: 1px solid #b98a3c" />
    <br />
    <h2 style="color: #b98a3c">WHAT WE OFFER</h2>
    <br />
    <ul>
      <li>A berth on every ship of the Trust</li>
      <li>Pay on the day you land</li>
    </ul>
    <br />
    <a href="https://trust.example.org/join" rel="nofollow"
      ><br /><img :src="picture(500, 1)" alt="Banner" width="500" /><br
    /></a>
    <br />
    <p>
      <a href="https://trust.example.org/join" style="color: #9cc4e4" rel="nofollow">SIGN ON NOW</a>
      or read <a :href="link('?view=Community')">the page of the Trust</a> first.
    </p>
    <br />
  </div>
  <component :is="'center'" v-else-if="letter.body === 'banner'">
    <br /><img :src="picture(468, 2)" alt="Banner" width="468" /><br /><br />
    <img :src="picture(468, 0)" alt="Prices" width="468" /><br />
  </component>
  <template v-else-if="letter.body === 'lesson'">
    <h4>Reference Material from {{ letter.who }}</h4>
    <table>
      <tbody>
        <tr>
          <td>
            A pier is yours for as long as you pay for it. The fee is due when you leave, not when
            you arrive.
          </td>
        </tr>
        <tr>
          <td>
            Every harbor keeps a list of what is stored there. You find it in your inventory, sorted
            by place.
          </td>
        </tr>
      </tbody>
    </table>
  </template>
  <template v-else
    ><template v-for="(line, index) in lines(letter.text)" :key="index"
      ><br v-if="index" />{{ line }}</template
    ></template
  >
</template>
