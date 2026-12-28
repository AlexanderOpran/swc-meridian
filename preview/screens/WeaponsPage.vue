<script setup lang="ts">
// The markup follows one saved copy of each page. It had one hostile group and a squad of two in
// fire delay. Friendlies, a droid's bars, someone without a delay, the words of an empty list and
// what the page says about a chosen group are guesses in the same pattern.
import { onMounted, ref } from 'vue'
import { fighters, own, targets, type Bar } from './weapons-data'

const props = defineProps<{ scenario: string | null }>()
const targeting = new URLSearchParams(location.search).get('view') === 'Weapons Targeting'
const groups = targeting ? targets(props.scenario) : []
const squad = targeting ? [] : fighters(props.scenario)
const page = ref<HTMLElement>()
const preview = ref('')

const members = [
  { label: 'Weapons Targeting', note: 'Select and attack multiple nearby targets at once.' },
  {
    label: 'Weapons Overview',
    note: 'Shows an overview of the weapons carried by you and your squad.',
  },
]
const words = ({ prefix, now, max }: Bar) =>
  `${prefix}: ${now.toLocaleString('en-US')} / ${max.toLocaleString('en-US')}`

/** The page's own script moves rows from table to table and never draws them again. */
onMounted(() => {
  const root = page.value
  const find = <T extends HTMLElement>(selector: string) => root?.querySelector<T>(selector)
  const section = find('#selected-target-section')
  if (!root || !section) return
  const boxes = () =>
    Array.from(root.querySelectorAll<HTMLInputElement>('.target-group-checkbox:checked'))

  function refresh() {
    const chosen = boxes()
    const slots = chosen.reduce((sum, box) => sum + Number(box.dataset.slots), 0)
    if (section) section.style.display = chosen.length ? '' : 'none'
    const status = find('#group-attack-status')
    if (status)
      status.textContent = chosen.length ? `${chosen.length} selected, ${slots} slots.` : ''
    const all = find<HTMLInputElement>('#show-friendlies-toggle')?.checked
    const sought = find<HTMLInputElement>('.qs_filter')?.value.toLowerCase() ?? ''
    for (const row of root?.querySelectorAll<HTMLElement>('.searchable_row') ?? []) {
      const kept = row.closest('#selected-target-table')
      const friend = row.dataset.friendly === '1' && !all
      const missed = !row.dataset.searchtext?.toLowerCase().includes(sought)
      row.style.display = !kept && (friend || missed) ? 'none' : ''
    }
  }
  function move(box: HTMLInputElement) {
    const row = box.closest('tr')
    const table = find(box.checked ? '#selected-target-table tbody' : '#target-table tbody')
    if (row) table?.append(row)
  }

  root.addEventListener('change', ({ target }) => {
    if (target instanceof HTMLInputElement && target.matches('.target-group-checkbox')) move(target)
    refresh()
  })
  root.addEventListener('input', refresh)
  find('#group-attack-clear')?.addEventListener('click', () => {
    for (const box of boxes()) {
      box.checked = false
      move(box)
    }
    refresh()
  })
  root.addEventListener('submit', (event) => {
    if (!(event.target instanceof HTMLFormElement)) return
    event.preventDefault()
    const sent = new FormData(event.target, event.submitter).getAll('targets[]')
    preview.value = groups
      .filter(({ uid }) => sent.includes(uid))
      .map(({ name }) => name)
      .join(', ')
  })
  refresh()
})
</script>

<template>
  <div id="flashmsgArea"></div>
  <div ref="page" class="cockpit_layout">
    <div class="cockpit_nav_row">
      <div class="cockpit_info_collapser" title="Hide/Show the side panel">
        <input type="button" value="◂" class="collapser_hide" />
      </div>
      <div id="cockpit_nav_bar" class="cockpit_nav_bar">
        <div class="expander hoveractivate">
          <div><input value="Travel ▼" type="button" /></div>
          <div class="tableheader expandhidden">
            <a href="?view=Ground%20Travel" aria-label="Movement"
              ><input type="button" value="Movement"
            /></a>
            <a href="?view=Board" aria-label="Board"><input type="button" value="Board" /></a>
          </div>
        </div>
        <div>
          <a href="?view=Scanner" title="" aria-label="Scanner"
            ><input type="button" value="Scanner"
          /></a>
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
          <div><input value="Weapons ▼" type="button" /></div>
          <div class="tableheader expandhidden">
            <div v-for="{ label, note } in members" :key="label">
              <a :href="'?view=' + encodeURIComponent(label)" :title="note" :aria-label="label"
                ><input type="button" :value="label"
              /></a>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="cockpit_row">
      <div id="cockpit_info_area" class="cockpit_info_area sticky">
        <div id="itemsFitoutContainer" class="tableheader">
          <div class="fitout_container">
            <img alt="Primary - Dock carbine" class="drag_equipped_item" :data-equipto="own" />
          </div>
        </div>
        <div id="cockpit_party_info" class="tableheader">1 + 2</div>
      </div>
      <div class="cockpit_main_data responsive">
        <template v-if="targeting">
          <h2 class="fancy">
            <span>Weapons Targeting</span>
            <span class="subtitle">
              <label
                title="Friendlies can be attacked, but by default they are hidden to make it easier to find targets."
                ><input id="show-friendlies-toggle" type="checkbox" /> Show friendlies</label
              >
              <input
                class="qs_filter"
                data-target-selector=".searchable_row"
                type="text"
                placeholder="Filter..."
                aria-label="Filter"
              />
            </span>
          </h2>
          <form id="group-attack-form" method="get">
            <input type="hidden" name="action" value="Ground Attack" />
            <input type="hidden" name="subaction" value="preview" />
            <input type="hidden" name="leader" :value="own" />
          </form>
          <div id="selected-target-section" style="display: none">
            <h3 class="fancy">Selected Targets</h3>
            <table id="selected-target-table" class="zebra zebratablehighlight">
              <tbody></tbody>
            </table>
            <div id="group-attack-bar" class="subtitle tablecell stickybottom">
              <span id="group-attack-status"></span>
              <input
                id="group-attack-submit"
                type="submit"
                form="group-attack-form"
                value="Attack Selected"
              />
              <input id="group-attack-clear" type="button" value="Clear" />
            </div>
          </div>
          <table id="target-table" class="zebra zebratablehighlight">
            <tbody>
              <tr v-if="!groups.length">
                <td>There are no targets near you.</td>
              </tr>
              <tr
                v-for="group in groups"
                :key="group.uid"
                class="searchable_row"
                :data-searchtext="[group.owner, group.uid.split(':')[1], group.name].join(' ')"
                :data-friendly="group.friendly ? 1 : 0"
              >
                <td>
                  <input
                    type="checkbox"
                    class="target-group-checkbox parental_checkbox"
                    form="group-attack-form"
                    name="targets[]"
                    :value="group.uid"
                    data-classification="1"
                    :data-location="`${group.x}, ${group.y}`"
                    :data-slots="group.slots"
                    :aria-label="group.name"
                  />
                </td>
                <td><img class="" alt="" :title="group.mark" height="20" width="20" /></td>
                <td>
                  <strong>{{ group.name }}</strong><br />
                  {{ group.owner }}<br />
                  At {{ group.x }}, {{ group.y }} range {{ group.range }}<br />
                  <form class="single-attack-form" method="get">
                    <input type="hidden" name="action" value="Ground Attack" />
                    <input type="hidden" name="subaction" value="preview" />
                    <input type="hidden" name="leader" :value="own" />
                    <input type="hidden" name="targets[]" :value="group.uid" />
                    <input type="submit" name="attack" value="Attack" />
                  </form>
                </td>
                <td>
                  <div class="squadmembers">
                    <div v-for="(member, index) in group.members" :key="index" class="squaddie">
                      <a
                        :href="member.picture"
                        rel="lightbox"
                        :title="`${member.type} ${member.name}`"
                        :data-title="`${member.type} <em>${member.name}</em>`"
                        ><img
                          :src="member.picture"
                          class="blockImage"
                          width="100"
                          height="100"
                          :alt="`${member.type} ${member.name}`"
                          loading="lazy"
                      /></a>
                      <div class="hsi_wrap">
                        <component :is="'hsi-bars3'"
                          ><component
                            :is="'coloured-status-bar3'"
                            v-for="bar in member.bars"
                            :key="bar.prefix"
                            :value="bar.now"
                            :value-max="bar.max"
                            :tooltip-prefix="bar.prefix"
                            ><div class="csb3-text-overlay" :title="words(bar)">
                              {{ words(bar).replace(bar.prefix + ': ', '') }}
                            </div></component
                          ></component
                        >
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </template>
        <template v-else>
          <h2 class="fancy">Squad Weapons Overview</h2>
          <div>
            <table class="zebra zebratablehighlight paddedtable hoverhighlight">
              <tbody>
                <tr
                  v-for="fighter in squad"
                  :id="'weapons-row-' + fighter.uid.replace(':', '_')"
                  :key="fighter.uid"
                >
                  <td>
                    <div
                      class="blockImage image_overlay"
                      :title="fighter.delay ? 'In Fire Delay' : undefined"
                    >
                      <img :src="fighter.picture" alt="" width="100" height="100" />
                      <div v-if="fighter.delay"><span>In Fire Delay</span></div>
                    </div>
                  </td>
                  <td class="hsi-cell">
                    <div class="hsi_wrap">
                      <component :is="'hsi-bars3'"
                        ><component
                          :is="'coloured-status-bar3'"
                          v-for="bar in fighter.bars"
                          :key="bar.prefix"
                          :value="bar.now"
                          :value-max="bar.max"
                          :tooltip-prefix="bar.prefix"
                          ><div class="csb3-text-overlay" :title="words(bar)">
                            {{ words(bar).replace(bar.prefix + ': ', '') }}
                          </div></component
                        ></component
                      >
                    </div>
                  </td>
                  <td>
                    <div class="weapons-group">
                      <div
                        v-for="mount in fighter.mounts"
                        :key="mount.label"
                        class="weapon-category"
                      >
                        <div class="weapon-category-label">{{ mount.label }}</div>
                        <div class="weapon-category-entries">
                          <div v-for="(arm, index) in mount.arms" :key="index" class="weapon-entry">
                            <div class="weapon-entry-images">
                              <a
                                v-for="(picture, at) in arm.pictures"
                                :key="at"
                                :href="picture"
                                rel="lightbox"
                                :title="`${arm.type} ${arm.name}`"
                                :data-title="`${arm.type} <em>${arm.name}</em>`"
                                ><img
                                  :src="picture"
                                  class="blockImage"
                                  width="40"
                                  height="40"
                                  :alt="`${arm.type} ${arm.name}`"
                                  loading="lazy"
                              /></a>
                            </div>
                            <div class="weapon-entry-name">
                              <span
                                :data-overlib-caption="'Weapon: ' + arm.type"
                                :data-overlib-text="arm.stats"
                                >{{ arm.type }}</span
                              >
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td class="weapons-actions">
                    <div class="weapons-actions-inner">
                      <a
                        v-if="fighter.managed"
                        :href="'?view=Equipment&viewpoint=' + fighter.uid"
                        aria-label="Manage NPC Items"
                        ><input type="button" value="Manage NPC Items"
                      /></a>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>
  </div>
  <Teleport to="body">
    <div v-if="preview" class="ui-dialog" role="dialog" aria-label="Ground Attack">
      <p>Preview of an attack on {{ preview }}</p>
      <button type="button" @click="preview = ''">Close</button>
    </div>
  </Teleport>
</template>

<style>
[class='cockpit_layout'] {
  padding: 8px 16px 24px;
  background: #002444;
  color: #dce8f5;
  font-size: 14px;
  overflow-wrap: anywhere;
}

[class='cockpit_layout'] a {
  color: #bcd8eb;
}

[class='cockpit_layout'] :is(.hidden, .expandhidden) {
  display: none;
}

.squaddie {
  display: inline-block;
}

.ui-dialog {
  position: fixed;
  z-index: 100;
  inset: 30% auto auto 50%;
  padding: 12px 18px;
  background: #002d46;
  color: #dce8f5;
  translate: -50% 0;
}
</style>
