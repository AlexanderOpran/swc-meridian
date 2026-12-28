<script setup lang="ts">
// The structure of the real market as it looks from outside one: the row of lists, one table per
// type, and beside them the totals, the warning and the box of current bids. Everything in it is
// invented. The list behind “View All Of This Type” and the bids only stand for pages that nobody
// has shown to Meridian yet.
import { ref } from 'vue'
import { categories, listed } from './market-data'

const props = defineProps<{ scenario: string | null }>()
const address = new URLSearchParams(location.search)
const category = Number(address.get('entity_type') ?? (props.scenario === 'empty' ? 3 : 12))
const title = categories.find(({ id }) => id === category)?.name ?? 'Items'
const kinds = listed(category, props.scenario)
const single = kinds.find(({ id }) => String(id) === address.get('type_id'))
const picture = ref('')

/** A link of this page. The theme and the case of the preview come along. */
function to(entity: number, type?: number) {
  const next = new URLSearchParams(location.search)
  next.set('view', 'Market')
  next.set('entity_type', String(entity))
  next.delete('type_id')
  if (type) next.set('type_id', String(type))
  return '?' + next.toString()
}
function total(entity: number) {
  return listed(entity, props.scenario)
    .reduce((sum, kind) => sum + kind.listed, 0)
    .toLocaleString('en-US')
}
</script>

<template>
  <div id="flashmsgArea"></div>
  <div class="tablecell horizontal-menu">
    <a v-for="{ id, name } in categories" :key="id" :href="to(id)">{{ name }}</a>
    <a href="?view=Forum" style="float: right">Traders Lounge</a>
  </div>

  <table class="market-fixture" style="width: 100%" cellpadding="2" cellspacing="0">
    <tbody>
      <tr>
        <td class="menucell" valign="top">
          <table style="width: 100%">
            <tbody>
              <tr>
                <td rowspan="2" valign="top" align="left">
                  <table style="width: 100%">
                    <tbody>
                      <tr>
                        <td align="center" valign="top">
                          <div style="width: 100%">
                            <h2 style="text-align: center">
                              {{ single ? single.name : title }} Listed on the Market
                            </h2>
                            <table v-if="single" class="tableheader" width="96%">
                              <tbody>
                                <tr>
                                  <th>Offer</th>
                                  <th>Seller</th>
                                </tr>
                                <tr v-for="offer in Math.min(single.listed, 5)" :key="offer">
                                  <td>{{ single.name }} no. {{ offer }}</td>
                                  <td>Orla Finch</td>
                                </tr>
                              </tbody>
                            </table>
                            <template v-for="kind in kinds" v-else :key="kind.id">
                              <div style="text-align: center">
                                <table width="96%" class="tableheader">
                                  <tbody>
                                    <tr>
                                      <td width="110" valign="middle" align="center">
                                        <!-- The game leaves this link empty. -->
                                        <a
                                          :href="`/rules/?${kind.chapter}&ID=${kind.id}`"
                                          target="_blank"
                                          v-text="''"
                                        ></a
                                        ><a
                                          :href="kind.large ? kind.art : '/noImageLarge.jpg'"
                                          rel="lightbox"
                                          :title="kind.name"
                                          :data-title="kind.name"
                                          @click.prevent="picture = kind.name"
                                          ><img
                                            :src="kind.art"
                                            class="blockImage"
                                            width="100"
                                            height="100"
                                            :alt="kind.name"
                                            :title="kind.name"
                                            draggable="true"
                                            loading="lazy"
                                        /></a>
                                      </td>
                                      <td valign="top" align="left" style="color: #fff">
                                        <strong>{{ kind.name }}</strong><br /><br />
                                        » Number Listed: {{ kind.listed }}<br />
                                        »<a :href="to(category, kind.id)"> View All Of This Type</a
                                        ><br />
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                              <br />
                            </template>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
                <td width="280" valign="top" align="left">
                  <table style="width: 100%">
                    <tbody>
                      <tr>
                        <td class="tableheader" valign="top" align="left">
                          <div style="text-align: center"><h3>Galactic Market</h3></div>
                          <span class="warning"
                            >You are not in a market. <br /><br />You must be in Trading Faction
                            owned Commerce Centre, Trading Station or Centrepoint Station to make
                            bids or sell.</span
                          ><br /><br />
                          <template v-for="{ id, name } in categories" :key="id">
                            » <a :href="to(id)"> {{ name }} </a> ({{ total(id) }} Listed) <br />
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <table style="width: 100%">
                    <tbody>
                      <tr>
                        <td class="tableheader" valign="top" align="left">
                          <div style="text-align: center"><h3>Current Bids</h3></div>
                          <div id="character_bids" style="width: 100%; height: 190px">
                            <a v-if="scenario === 'bids'" href="?view=Market">Power Cell</a>
                            <template v-else>None</template>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
  <p v-if="picture" class="fixture-lightbox" role="dialog" aria-label="Large picture">
    {{ picture }}
    <button type="button" @click="picture = ''">Close picture</button>
  </p>
</template>

<style>
.market-fixture {
  font-size: 12px;

  & .tableheader {
    border: 1px solid #1c4a63;
    background: #002b42;
  }

  & .warning {
    color: #ff5b52;
    font-weight: 700;
  }
}

/* The game shows it over everything else on the page. */
.fixture-lightbox {
  position: fixed;
  z-index: 9999;
  inset: 20% 20% auto;
  margin: 0;
  padding: 48px;
  background: #003750;
  color: #fff;
  text-align: center;
}

@media (width <= 600px) {
  .market-fixture table {
    table-layout: fixed;
  }
}
</style>
