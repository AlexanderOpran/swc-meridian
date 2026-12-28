<script setup lang="ts">
// The game's ground map. Ground Travel, the Scanner and craft on the ground share its markup.
import { computed } from 'vue'
import { halo, pitch, side, strips, terrain, type Place } from './ground-data'

const props = defineProps<{
  world: Place
  here: Place['here']
  path: NonNullable<Place['path']>
}>()
const px = (value: number) => value * pitch + 'px'
const seat = (x: number, y: number, width = 1) => ({
  position: 'absolute' as const,
  top: px(y),
  left: px(x),
  width: px(width),
  height: px(1),
  backgroundSize: '20px 20px',
})
const full = px(side)
const lasers = computed(() => JSON.stringify(props.world.shots))
const explosions = computed(() =>
  JSON.stringify(props.world.shots.flatMap(({ from, to: at }) => [from, at])),
)
</script>

<template>
  <div
    class="drawmap not-selectable"
    :style="{ width: full, height: full, position: 'relative' }"
    :data-fullsize="side * pitch"
    :data-squaresize="pitch"
    data-layer="0"
  >
    <div
      :style="{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url(${terrain})`,
      }"
    ></div>
    <div class="drawMapScannerIcons">
      <div
        v-for="pack in world.packs"
        :key="pack.name + pack.x"
        :style="{ ...seat(pack.x, pack.y), backgroundImage: `url(${pack.icon})` }"
      ></div>
    </div>
    <div class="drawMapSensors">
      <div
        v-for="strip in strips(world)"
        :key="strip.y"
        class="semitrans sensorSemiTrans"
        :style="{
          ...seat(strip.x, strip.y, strip.width),
          background: 'rgb(255 255 255 / 15%)',
        }"
      ></div>
      <div class="semitrans fogSemiTrans hidden" :style="seat(0, 0, side)"></div>
    </div>
    <div
      class="drawMapTargetHalo"
      :style="{ ...seat(here.x, here.y), backgroundImage: `url(${halo})` }"
    ></div>
    <div v-if="path.length" class="drawMapPath">
      <div
        v-for="(spot, index) in path"
        :key="index"
        class="drawMapTargetHalo"
        :style="seat(spot.x, spot.y)"
      ></div>
    </div>
    <div
      v-if="world.shots.length"
      id="maps_combat_layer_1"
      class="drawMapCombatLayer"
      :data-lasers="lasers"
      :data-explosions="explosions"
    ></div>
    <a id="mapSizeCog_1" class="map-size-cog" title="Change map size">Size</a>
  </div>
</template>
