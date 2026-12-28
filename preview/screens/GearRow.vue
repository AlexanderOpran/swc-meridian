<script setup lang="ts">
import { computed } from 'vue'
import { cubic, ids, kilograms, places, room, type Thing } from './equipment-data'

// One card of the page's gear list, with the part that its Info link opens.
const props = defineProps<{ thing: Thing; held: boolean }>()

const place = computed(() => places.find(({ code }) => code === props.thing.at)?.name ?? '')
const lines = computed(() => [
  ...(place.value ? [`Equipped to ${place.value.replace('#', '')}`] : []),
  `Owner: ${props.thing.owner}`,
])
const fits = computed(() =>
  props.thing.kind.fits.map((fit) => places.find(({ code }) => code === fit)?.name).join(', '),
)
const words = computed(() =>
  [props.thing.id, props.thing.name, props.thing.kind.type, 'items', props.thing.owner]
    .join(' ')
    .toLowerCase(),
)
const meters = computed(() => {
  const { holds } = props.thing
  if (!holds) return []
  return [
    { value: holds.kg / 1000, max: holds.maxKg / 1000, unit: kilograms, scale: 1000 },
    { value: holds.m3, max: holds.maxM3, unit: cubic, scale: 1 },
  ].map(({ value, max, unit, scale }) => ({
    value,
    max,
    text: `${unit(value * scale)} / ${unit(max * scale)}`,
  }))
})
const contents = computed(() => `?view=Equipment&subaction=contents&param=12:${props.thing.id}`)
</script>

<template>
  <div
    :id="'ajax_item_' + thing.id"
    class="item_box_wrap searchable_box"
    :data-searchtext="words"
    :data-filter-category="thing.kind.category"
    :data-filter-type="'12:' + thing.kind.type"
    :data-filter-owner="ids[thing.owner]"
  >
    <div class="item_box" :class="{ drop_container: thing.holds }" :data-entityid="thing.id">
      <div
        :id="'item_' + thing.id"
        class="drag_item image_wrap"
        :data-entityid="thing.id"
        data-entitytype="12"
        :data-type="'12:' + thing.kind.type"
        :data-equipto="ids[thing.wearer] ?? '1:4101'"
        :data-equipped="thing.at || ''"
        :data-slots="thing.kind.fits.join(' ')"
        data-crate=""
        :style="held ? 'outline: 1px solid #ffc864' : undefined"
      >
        <img
          :src="thing.kind.art"
          class="blockImage"
          width="50"
          height="50"
          :alt="thing.kind.type"
          draggable="true"
          loading="lazy"
        />
      </div>
      <div class="desc_wrap">
        <p>
          <strong
            ><span :id="'rename_12_' + thing.id" class="textInlineEdit" data-maxlength="50">{{
              thing.name
            }}</span></strong
          >
        </p>
        <p>
          <a href="?view=Rules">{{ thing.kind.type }}</a>
        </p>
        <p v-for="line in lines" :key="line">{{ line }}</p>
      </div>
      <div class="check_wrap">
        <input
          type="checkbox"
          name="item[]"
          :value="thing.id"
          :title="'Item ID: ' + thing.id"
          :aria-label="thing.name"
        />
      </div>
      <div class="action_wrap">
        <a v-if="thing.holds" :href="contents" aria-label="Contents"
          ><input type="button" value="Contents"
        /></a>
        <input type="button" class="expand" value="Info" />
      </div>
      <div class="expand_wrap">
        <div class="image_wrap">
          <a :href="contents" rel="lightbox"
            ><img
              :src="thing.kind.art"
              class="blockImage"
              width="100"
              height="100"
              :alt="thing.kind.type"
              loading="lazy"
          /></a>
        </div>
        <div class="desc_wrap">
          <p>
            <strong>{{ thing.name }}</strong>
          </p>
          <p>{{ thing.kind.type }}</p>
          <p v-for="line in lines" :key="line">{{ line }}</p>
          <component
            :is="'coloured-status-bar3'"
            v-for="meter in meters"
            :key="meter.text"
            :title="meter.text"
            :tooltip="meter.text"
            :value="meter.value"
            :value-max="meter.max"
            inverted="1"
            ><div class="csb3-flexbar">
              <div class="csb3-text-overlay" :title="meter.text">{{ meter.text }}</div>
            </div></component
          >
        </div>
        <div class="action_wrap">
          <a v-if="thing.holds" :href="contents" aria-label="Contents"
            ><input type="button" value="Contents"
          /></a>
        </div>
        <div v-if="thing.flavor" class="flavor">{{ thing.flavor }}</div>
        <div v-if="thing.kind.details.length" class="desc_expand">
          <p><strong>Details:</strong></p>
          <ul class="noStyle">
            <li v-for="line in thing.kind.details" :key="line">{{ line }}</li>
          </ul>
        </div>
        <div class="desc_expand">
          <p><strong>Item Stats:</strong></p>
          <p v-if="fits">Equippable: {{ fits }}</p>
          <p>Lockable: No</p>
          <p>Item ID: <a :href="'?view=Inventory&id=12:' + thing.id">#{{ thing.id }}</a></p>
        </div>
        <div class="desc_expand">
          <p><strong>Cargo Stats:</strong></p>
          <p>Weight: {{ kilograms(thing.kg) }}</p>
          <p>Volume: {{ room(thing.m3) }}</p>
          <template v-if="thing.holds">
            <p>Weight Cap: {{ kilograms(thing.holds.maxKg) }}</p>
            <p>Vol Cap: {{ room(thing.holds.maxM3) }}</p>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
