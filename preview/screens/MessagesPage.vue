<script setup lang="ts">
// The markup of the real mailbox, with fictional people in it. An empty mailbox and the page for
// writing are guesses, because the saved page showed neither.
import { onMounted, ref, useTemplateRef } from 'vue'
import { previewLink } from '../theme'
import EventsPage from './EventsPage.vue'
import LetterBody from './LetterBody.vue'
import { lettersFor, picture, timeOf } from './messages-data'

const props = defineProps<{ scenario: string | null }>()
const query = new URLSearchParams(location.search)
const demo = !location.pathname.includes('/native')
const link = (path: string) => (demo ? previewLink(path) : path)
const box = (mode: string) => link(mode ? `?view=Messages&mode=${mode}` : '?view=Messages')
const person = (who: string, more: string) =>
  link(`?view=Messages&mode=dialog&tHand=${encodeURIComponent(who)}&${more}`)
const letters = ref(lettersFor(props.scenario))
const pane = useTemplateRef<HTMLElement>('pane')

/** The game listens for its own links in one place. Whether it asks first is not known. */
onMounted(() =>
  pane.value?.addEventListener('click', ({ target }) => {
    const link = target instanceof Element ? target.closest('.ui-ajax-call') : null
    const id = link?.closest('.messagebubble')?.id
    if (id) letters.value = letters.value.filter((letter) => `message_${letter.id}` !== id)
  }),
)
</script>

<template>
  <EventsPage v-if="query.get('view') === 'Events'" :scenario="scenario" />
  <div v-else class="messages-panel">
    <div class="messages-left">
      <img
        :src="picture(120, 1)"
        width="238"
        height="600"
        v-bind="{ border: 0 }"
        alt=""
        usemap="#boxes"
      />
      <map name="boxes">
        <area shape="rect" alt="Sent Messages" coords="40,220,180,240" :href="box('sent')" />
        <area shape="rect" alt="Send Message" coords="40,170,180,190" :href="box('send')" />
        <area shape="rect" alt="Read Messages" coords="40,120,180,140" :href="box('')" />
      </map>
    </div>
    <div class="messages-top"><div>Messages: Fictional Post Office</div></div>
    <div class="messages-small-menu">
      <div class="tablecell horizontal-menu">
        <a :href="box('')">Read Messages</a>
        <a :href="box('send')">Send Messages</a>
        <a :href="box('sent')">Sent Messages</a>
      </div>
    </div>
    <div ref="pane" class="messages-pane">
      <form v-if="query.has('mode')" @submit.prevent>
        <label>To <input name="receiver" type="text" /></label>
        <label>Text <textarea name="text" rows="8"></textarea></label>
        <input type="submit" value="Send" />
      </form>
      <form v-else method="POST" name="darknessMessage" action="" @submit.prevent>
        <input type="hidden" name="newMessages" value="" />
        <div
          v-for="(letter, index) in letters"
          :id="'message_' + letter.id"
          :key="letter.id"
          class="messagebubble"
        >
          <div class="messagedate">
            {{ timeOf(letter.ago) }}: Message from
            <template v-if="letter.guide"
              >{{ letter.who }} (<span class="protected-asset-font">Quest NPC</span>)</template
            >
            <a
              v-else
              :href="
                letter.profile
                  ? link('?view=Profile&tHand=' + encodeURIComponent(letter.who))
                  : person(letter.who, 'mode=send')
              "
              >{{ letter.who }}</a
            >
          </div>
          <div class="messagecontentwrap">
            <div class="messageavatar">
              <img
                :src="picture(100, index)"
                class="blockImage"
                width="100"
                height="100"
                :alt="letter.who"
                :title="letter.who"
                loading="lazy"
              />
            </div>
            <div class="messagecontent">
              <div><LetterBody :letter="letter" :link="link" /></div>
            </div>
          </div>
          <div class="messagecontrols">
            <a v-if="!letter.guide" :href="person(letter.who, 'newMessages=')">Reply</a>
            <a
              class="ui-ajax-call"
              data-ajax-cls="MessageUtil"
              data-ajax-method="ajaxDeleteMessage"
              :data-ajax-args="`[${letter.id}]`"
              >Delete</a
            >
            <a v-if="!letter.guide" :href="person(letter.who, 'hide_dialog=true')">View History</a>
          </div>
        </div>
        <div class="messages-archive-note">
          Showing messages from Year 28 Day 32 till Year 27 Day 310.
          <a :href="link('?view=Messages&start=1&end=2')"> Show More.</a>
        </div>
      </form>
    </div>
  </div>
</template>

<style>
.messages-panel {
  color: #ccc;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.messages-left {
  float: left;
  width: 238px;
}

.messages-small-menu {
  display: none;
}

.messages-pane,
.messages-top {
  margin-left: 238px;
}

.messagebubble {
  margin-bottom: 10px;
}

.messagedate {
  padding: 3px;
  background: #002d46;
  color: #fff;
}

.messagecontentwrap,
.messagecontrols {
  display: flex;
  gap: 10px;
  padding: 5px;
  background: #003750;
}

.messagecontrols a {
  cursor: pointer;
}
</style>
