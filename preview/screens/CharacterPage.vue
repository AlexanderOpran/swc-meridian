<script setup lang="ts">
// The markup of the real character sheet, with a fictional character. The faction, the wounded
// character and the profile texts are guesses, because the saved page had none of them.
import { ref } from 'vue'
import { previewLink } from '../theme'
import { escaped, picture, sheet, short } from './character-data'

const props = defineProps<{ scenario: string | null }>()
const demo = !location.pathname.includes('/native')
const link = (query: string) => (demo ? previewLink(query) : query)
const page = sheet(props.scenario)
const [condition, mark] = page.condition
const [health, most] = page.health
const { now, span, total, next } = page.experience
const count = (value: number) => value.toLocaleString('en-US')
const earned = `${count(total)} / ${count(next)} XP\n${count(next - total)} XP To Level ${page.level + 1}`
const portrait = picture(100, 0)
const emblem = picture(140, 1)
const menu = [
  ['Character Sheet', '?view=Character&strMode=sheet'],
  ['Action Slots', '?view=Action+Slots'],
  ['Identify Friend and Foe', '?view=Identify+Friend+and+Foe'],
  ['Achievements', '?view=Achievements&strMode=achievements'],
  ['Edit Profile', '?view=Edit+Profile&strMode=profile'],
  ['Update Avatar', '?view=Update+Avatar&strMode=avatar'],
  ['Test Character Creation', '?view=Test+Character+Creation&override=yes'],
] as const
const chapters = [
  'I learned to read a chart before I could reach the table it lay on. My mother kept the harbor light at Bellshore, and every ship that passed had a name, a cargo and a debt.',
  'At nineteen I signed on with a survey crew. We mapped shoals nobody had asked about, and we were paid as if nobody had asked.',
  'The Trust took me on after the winter when three freighters went missing. I found two of them. The third found me.',
  'Since then I repair what others give up on. Pumps, docking clamps, now and then a crew.',
  'People say that I am hard to surprise. They mean that I look bored when I am counting the exits.',
]
/** Stands for the game's script, which asks before this link opens. */
const asking = ref(false)
const terms =
  'I accept that skills can change after I assign them, and that no point is given back. This is a fictional notice.'
</script>

<template>
  <div class="tablecell horizontal-menu">
    <a v-for="[label, query] in menu" :key="label" :href="link(query)">{{ label }}</a>
  </div>

  <div class="two-columns" style="margin-bottom: 10px">
    <div class="column-item">
      <h2 class="fancy">
        <span><strong>{{ page.name }}</strong></span>
      </h2>
      <table cellpadding="3" cellspacing="0" class="character" width="100%">
        <tbody>
          <tr>
            <td class="tablecell" rowspan="2" align="center" valign="top">
              <img
                :src="portrait"
                class="blockImage"
                width="100"
                height="100"
                :alt="page.name"
                :title="page.name"
                loading="lazy"
              />
              <span class="hp_status" :class="mark">{{ condition }}</span>
              <br />
              <em>{{ page.kind }}</em>
            </td>
            <td class="tablecell highlightHoverDark" valign="top">
              <component
                :is="'hp-bar3'"
                width="200"
                height="20"
                :hp="health"
                :hp-initial="health"
                :hp-max="most"
              >
                <component
                  :is="'coloured-status-bar3'"
                  width="200"
                  height="20"
                  :value="health"
                  :value-max="most"
                  :value-initial="health"
                  tooltip-prefix="HP"
                >
                  <div class="csb3-text-overlay" :title="`HP: ${health} / ${most}`">
                    {{ health }} / {{ most }}
                  </div>
                </component>
              </component>
              <component
                :is="'coloured-status-bar3'"
                width="200"
                height="20"
                :value="now"
                :value-max="span"
                :title="`Next in ${short(next - total)} XP`"
                :tooltip="earned"
                unit="XP"
              >
                <div class="csb3-text-overlay" :title="earned">
                  Next in {{ short(next - total) }} XP
                </div>
              </component>
              Level: {{ page.level }} <br />
              Skill Points: {{ page.points }} SP
              <a
                v-if="page.points"
                :href="link('?view=Assign+Skill+Points&strMode=distribute')"
                class="ui-confirmed"
                data-confirm-button="Assign Skill Points"
                :data-confirm-message="terms"
                @click.prevent="asking = true"
              >
                (<u>Assign</u>)
              </a>
              <br />
              Respec Points: {{ page.respec }} RP
              <br />
              Created: {{ page.created }}<br />
              ID: <a :href="link('?view=Profile')">#{{ page.id }}</a> <br />
              <template v-if="page.extra">{{ page.extra }}<br /></template>
              <br />
              <a :href="link('?view=Reset+Skills&strMode=resetCharacterSkills')"
                ><u>Reset Skills</u></a
              ><br />
              <br />
              <a :href="link('?view=Drop+Character&strMode=dropCharacter')"
                ><u>Drop Character</u></a
              >
            </td>
            <td class="tablecell" rowspan="2" align="center" valign="middle">
              <div style="display: flex; align-items: center; justify-content: center">
                <img
                  :src="emblem"
                  style="max-width: 70px; max-height: 70px; margin: auto"
                  :alt="page.faction + ' Logo'"
                  :title="page.faction + ' Logo'"
                  loading="lazy"
                />
              </div>
              <strong>{{ page.faction }}</strong>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="column-item">
      <h2 class="fancy">Biography</h2>
      <div class="tablecell" style="padding: 5px">
        <div class="tableheader" style="min-height: 100px; padding: 5px">
          <template v-if="page.texts === 'some'">
            Born at the harbor light of Bellshore.<br /><br />
            Surveyor, then salvager. She repairs what others give up on.
          </template>
          <template v-else-if="page.texts === 'long'">
            <template v-for="chapter in [...chapters, ...chapters]" :key="chapter"
              >{{ chapter }}<br /><br
            /></template>
          </template>
        </div>
      </div>
    </div>

    <div class="column-item">
      <h2 class="fancy">Description</h2>
      <div class="tablecell" style="padding: 5px">
        <div id="char_desc" class="tableheader" style="height: 100px; overflow: auto; padding: 5px">
          <div id="char_desc_cons">
            <template v-if="page.texts !== 'none'">
              A tall woman in a <b>grey survey coat</b>.<br />
              <img :src="portrait" width="40" height="40" alt="" /><br />
              She carries a <a :href="link('?view=Profile')">brass sextant</a> &lt;always&gt;.
            </template>
          </div>
        </div>
      </div>
    </div>

    <div class="column-item">
      <h2 class="fancy">Forum Signature</h2>
      <div class="tablecell" style="padding: 5px">
        <div id="char_sig" class="tableheader" style="height: 100px; overflow: auto; padding: 5px">
          <div id="char_sig_cons"></div>
        </div>
      </div>
    </div>
  </div>

  <div class="two-columns" style="margin-bottom: 10px">
    <div
      v-for="group in page.groups"
      :key="group.name"
      class="column-item skillBlock"
      :data-group="group.mark"
    >
      <h2 class="fancy" style="margin-bottom: 3px">{{ group.name }}</h2>
      <div class="tablecell">
        <table width="100%" class="tiger_stripes">
          <tbody>
            <tr v-for="[name, level, hint] in group.skills" :key="name">
              <td :data-overlib-caption="escaped(name)" :data-overlib-text="escaped(hint)">
                {{ name }}
              </td>
              <td align="center" width="70">{{ level }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="asking" class="game-question" role="alertdialog" aria-label="Assign Skill Points">
      <p>{{ terms }}</p>
      <a :href="link('?view=Assign+Skill+Points&strMode=distribute')">Assign Skill Points</a>
      <button type="button" @click="asking = false">Cancel</button>
    </div>
  </Teleport>
</template>

<style>
.two-columns {
  columns: 2 420px;
  column-gap: 10px;
  color: #dce8f5;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.two-columns .column-item {
  break-inside: avoid;
  margin-bottom: 10px;
}

:is(.horizontal-menu, .two-columns) :is(h2, .tablecell),
.horizontal-menu {
  margin: 0;
  padding: 6px;
  background: #002c44;
}

:is(.horizontal-menu, .two-columns) a {
  color: #bcd8eb;
}

.horizontal-menu a {
  margin-inline-end: 12px;
}

.game-question {
  position: fixed;
  z-index: 99999;
  inset: 30vh auto auto 50%;
  width: min(420px, 90vw);
  padding: 16px;
  border: 1px solid #1d5877;
  background: #001b2c;
  color: #dce8f5;
  translate: -50%;
}

.game-question a {
  margin-inline-end: 16px;
  color: #bcd8eb;
}
</style>
