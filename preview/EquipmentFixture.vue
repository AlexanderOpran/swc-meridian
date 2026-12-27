<script setup lang="ts">
// This fictional body stays the same with or without the extension. The
// exercise here is crossing from inventory into an independent, editable UI.
import { computed, ref, useTemplateRef } from 'vue'
import type { Item } from './item-data'

const props = defineProps<{ items: Item[]; returnHref: string }>()
const query = ref('')
const filter = useTemplateRef<HTMLInputElement>('filter')
const worn = computed(() => props.items.slice(0, 3))
const nearby = computed(() => {
  const match = query.value.trim().toLowerCase()
  return props.items
    .slice(3, 10)
    .filter((item) =>
      [item.name, item.type, item.condition].some((value) => value.toLowerCase().includes(match)),
    )
})

function clear() {
  query.value = ''
  filter.value?.focus()
}
</script>

<template>
  <div class="equipment-example">
    <div class="equipment-location">
      <h1>Equipment</h1>
      <span>Training locker · Fictional loadout</span>
      <a :href="returnHref">Return to items</a>
    </div>
    <div class="equipment-columns">
      <div>
        <table>
          <caption>
            Equipped
          </caption>
          <tbody>
            <tr v-for="item in worn" :key="item.id">
              <th scope="row">
                <img :src="item.art" alt="" width="58" height="58" />{{ item.slot }}
              </th>
              <td>
                {{ item.name }}<br /><span :class="{ attention: item.condition !== 'Ready' }">{{
                  item.condition
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="gear-list">
        <h2>Nearby equipment</h2>
        <form role="search" aria-label="Training locker" @submit.prevent>
          <label>
            <span>Filter nearby equipment</span>
            <input
              ref="filter"
              v-model="query"
              type="search"
              autocomplete="off"
              placeholder="Try survey"
            />
          </label>
          <button type="button" :disabled="!query" @click="clear">Clear filter</button>
        </form>
        <ul v-if="nearby.length">
          <li v-for="item in nearby" :key="item.id">
            <img :src="item.art" alt="" width="66" height="66" />
            <div><strong>{{ item.name }}</strong><br />{{ item.type }}</div>
            <span :class="{ attention: item.condition !== 'Ready' }">{{ item.condition }}</span>
          </li>
        </ul>
        <p v-else role="status">No nearby equipment matches that filter.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.equipment-example {
  color: #dce8f5;
  font-size: 15px;
  overflow-wrap: anywhere;
  container-type: inline-size;
}

.equipment-location,
.equipment-columns,
.gear-list form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
}

.equipment-location {
  padding: 12px 18px;
  background: #002444;
}

.equipment-location a {
  margin-left: auto;
  padding-block: 6px;
}

.equipment-example h1 {
  margin: 0;
  font-size: 24px;
}

.equipment-columns {
  align-items: flex-start;
  margin-top: 5px;
  gap: 5px;
}

.equipment-columns > div:first-child {
  flex: 0 0 238px;
}

.equipment-example table {
  width: 100%;
  border-collapse: collapse;
}

.equipment-example caption,
.gear-list h2 {
  margin: 0;
  padding: 8px 14px;
  background: #095071;
  font-size: 16px;
  font-weight: 600;
  color: white;
  text-align: left;
}

.equipment-example :is(th, td) {
  padding: 10px;
  background: #002444;
  border-bottom: 1px solid #214660;
}

.equipment-example th {
  width: 66px;
  font-weight: 450;
  color: #bcd8eb;
}

.equipment-example img {
  display: block;
  margin-inline: auto;
}

.gear-list {
  flex: 1;
  min-width: 0;
}

.gear-list form {
  padding: 14px;
}

.gear-list label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  min-width: 0;
}

.gear-list :is(input, button) {
  min-height: 40px;
  padding: 6px 12px;
  border: 1px solid #7095b2;
  background: #05203a;
  color: white;
  border-radius: 3px;
  box-sizing: border-box;
}

.gear-list input::placeholder {
  color: #b4cad8;
}

.gear-list button:disabled {
  border-color: #375875;
  color: #91a9c1;
}

.gear-list ul {
  padding: 0;
  margin: 0;
  list-style: none;
}

.gear-list li {
  display: grid;
  padding: 8px 16px;
  grid-template-columns: 66px minmax(0, 1fr) minmax(96px, 25%);
  gap: 5px 16px;
  align-items: center;
  background: #002444;
  border-top: 1px solid #214660;
}

.gear-list li:nth-child(even) {
  background: #011d35;
}

.gear-list strong {
  font-size: 16px;
  font-weight: 600;
  color: white;
}

.gear-list p {
  padding: 16px;
}

.attention {
  color: #ffcd73;
}

@container (width < 720px) {
  .equipment-columns > div:first-child,
  .gear-list {
    flex-basis: 100%;
  }

  .equipment-example tbody {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .equipment-example :is(th, td) {
    display: block;
    width: auto;
    border: 0;
    padding: 6px;
    text-align: center;
  }

  .gear-list li {
    grid-template-columns: 66px minmax(0, 1fr);
  }

  .gear-list img {
    grid-row: span 2;
  }

  .gear-list li > span {
    grid-column: 2;
  }
}
</style>
