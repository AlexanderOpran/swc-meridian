<script setup lang="ts">
import { computed, ref } from 'vue'
import { fleet } from './fleet'
import PreviewLinks from './PreviewLinks.vue'
import ShipArt from './ShipArt.vue'
import { previewLink } from './theme'

const params = new URLSearchParams(location.search)
const screen = params.get('view') ?? 'inventory'
const initial = params.get('case')
const data = ref(initial === 'empty' ? [] : fleet())
const selected = ref<string[]>([])
const group = ref('')
const receipt = ref('')
const currentFile = location.pathname
const demo = !currentFile.endsWith('native.html')
const screens = ['Overview', 'Inventory', 'Travel', 'Messages']
const all = computed({
  get: () =>
    data.value.length > 0 &&
    data.value.every((ship) => ship.disabled || selected.value.includes(ship.id)),
  set: (checked: boolean) => {
    selected.value = checked
      ? data.value.filter((ship) => !ship.disabled).map((ship) => ship.id)
      : []
  },
})

function update() {
  const first = data.value[0]
  if (!first) return
  first.status = 'Hull damage'
  first.hull = '41/100'
  first.warning = true
  const last = data.value.at(-1)
  if (last && last.id !== '484802') {
    data.value.push({ ...last, id: '484802', name: 'Uncharted Waters', model: 'Onyx yacht' })
  }
  receipt.value = 'Inventory updated. Check the first ship’s hull.'
}

function assignGroup() {
  receipt.value = `Assigned ${selected.value.length} selected ships to ${group.value}.`
}
</script>

<template>
  <nav aria-label="Game">
    <a
      v-for="name in screens"
      :key="name"
      :href="demo ? previewLink('?view=' + name.toLowerCase()) : '?view=' + name.toLowerCase()"
      :aria-current="screen === name.toLowerCase() ? 'page' : undefined"
      >{{ name }}</a
    >
    <time datetime="12:46">Year 28 · Day 32</time>
  </nav>

  <main v-if="screen === 'inventory'">
    <h1>Ship inventory</h1>
    <form aria-label="Ship inventory" @submit.prevent="assignGroup">
      <table aria-label="Ships">
        <caption>
          Sample fleet · Hull points remaining / capacity
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <input
                v-model="all"
                type="checkbox"
                aria-label="Select all ships"
                :disabled="!data.length"
                :indeterminate="selected.length > 0 && !all"
              />
            </th>
            <th scope="col">Ship</th>
            <th scope="col">System</th>
            <th scope="col">Cargo</th>
            <th scope="col">Hull</th>
            <th v-if="initial !== 'missing'" scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ship in data" :key="ship.id">
            <td>
              <input
                v-model="selected"
                type="checkbox"
                name="ships"
                :value="ship.id"
                :disabled="ship.disabled"
                :aria-label="'Select ' + ship.name"
              />
            </td>
            <td>
              <ShipArt :index="ship.art" /><strong>{{ ship.name }}</strong> <small>{{
                ship.model
              }}</small>
            </td>
            <td><b>{{ ship.system }}</b> <small>{{ ship.position }}</small></td>
            <td>{{ ship.cargo }}</td>
            <td>{{ ship.hull }}</td>
            <td v-if="initial !== 'missing'">
              <strong v-if="ship.warning">{{ ship.status }}</strong>
              <span v-else>{{ ship.status }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      <fieldset>
        <legend>Selected ships ({{ selected.length }})</legend>
        <label for="group"
          >Group name<input id="group" v-model="group" type="text" name="group" required
        /></label>
        <button type="submit" :disabled="selected.length === 0">Assign group to selection</button>
      </fieldset>
      <output aria-label="Inventory feedback" aria-live="polite">{{ receipt }}</output>
    </form>
  </main>

  <main v-else class="destination">
    <h1>{{ screens.find((name) => name.toLowerCase() === screen) ?? 'Unknown destination' }}</h1>
    <p v-if="screen === 'overview'">
      The fictional fleet has {{ data.length }} ships.
      {{ data.filter((ship) => ship.warning).length }} have hull damage.
    </p>
    <ul v-else-if="screen === 'travel'">
      <li v-for="ship in data.filter((item) => item.status === 'In transit')" :key="ship.id">
        {{ ship.name }} · In transit · {{ ship.system }}
      </li>
    </ul>
    <p v-else-if="screen === 'messages'">No messages in this fictional account.</p>
    <a :href="demo ? previewLink('?view=inventory') : '?view=inventory'"
      >Return to ship inventory</a
    >
  </main>

  <footer class="preview-strip">
    <span>Fictional fleet · Local fixture</span>
    <template v-if="screen === 'inventory'">
      <button v-if="data.length" type="button" @click="update">Simulate update</button>
      <a :href="previewLink(data.length ? '?case=empty' : '?')">{{
        data.length ? 'Empty inventory' : 'Full inventory'
      }}</a>
    </template>
    <PreviewLinks inventory="ships" :native="!demo" />
  </footer>
</template>
