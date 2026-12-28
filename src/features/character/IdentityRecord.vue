<script setup lang="ts">
import UiIcon from '../../ui/UiIcon.vue'
import { toneOf } from '../location/model'
import ArtCanvas from '../screens/ArtCanvas.vue'
import { share } from '../screens/load'
import VitalBar from './VitalBar.vue'
import type { CharacterModel } from './model'

defineProps<{ model: CharacterModel }>()
const whole = (value: number) => value.toLocaleString('en-US')
</script>

<template>
  <section class="record" :class="{ spending: model.points }" aria-label="Character Sheet">
    <div class="who">
      <component
        :is="model.editPortrait ? 'a' : 'span'"
        v-if="model.portrait"
        class="portrait"
        :href="model.editPortrait?.href"
        :title="model.editPortrait?.label"
        :aria-label="model.editPortrait?.label"
      >
        <ArtCanvas :paint="model.portrait" />
        <span v-if="model.editPortrait" class="portrait-edit"
          ><UiIcon name="edit" :size="15"
        /></span>
      </component>
      <div class="who-words">
        <h2 :class="{ long: model.name.length > 24 }">{{ model.name }}</h2>
        <p v-if="model.kind" class="kind">{{ model.kind }}</p>
        <p v-if="model.faction" class="faction">
          <ArtCanvas v-if="model.faction.emblem" :paint="model.faction.emblem" />
          <span
            ><a v-if="model.faction.href" :href="model.faction.href">{{ model.faction.name }}</a
            ><template v-else>{{ model.faction.name }}</template
            ><small v-for="line in model.faction.lines" :key="line">{{ line }}</small></span
          >
        </p>
        <dl v-if="model.papers.length" class="papers">
          <div v-for="paper in model.papers" :key="paper.label">
            <dt>{{ paper.label }}</dt>
            <dd>
              <a v-if="paper.href" :href="paper.href">{{ paper.value }}</a
              ><template v-else>{{ paper.value }}</template>
            </dd>
          </div>
        </dl>
      </div>
    </div>

    <div class="standing">
      <p class="rank"><small>Level</small> <b>{{ model.level }}</b></p>
      <div v-if="model.experience" class="climb">
        <p class="vital">
          <strong>{{ model.experience.text }}</strong>
          <span :title="model.experience.total || undefined"
            >{{ whole(model.experience.load.now) }} /
            {{ whole(model.experience.load.max) }} XP</span
          >
        </p>
        <VitalBar
          label="Experience"
          progress
          :load="model.experience.load"
          :words="model.experience.text"
        />
        <span v-if="model.experience.next" class="rank-next" aria-hidden="true">{{
          model.experience.next
        }}</span>
      </div>
      <div v-if="model.condition || model.health" class="health">
        <p class="vital">
          <strong v-if="model.condition" :class="{ warning: model.condition.warning }"
            ><UiIcon :name="model.condition.warning ? 'warning' : 'check'" :size="16" />{{
              model.condition.text
            }}</strong
          >
          <span v-if="model.health"
            ><b>{{ whole(model.health.now) }}</b> / {{ whole(model.health.max) }} HP</span
          >
        </p>
        <VitalBar
          v-if="model.health"
          label="Health"
          :class="toneOf('HP', share(model.health.now, model.health.max))"
          :load="model.health"
          :words="`${whole(model.health.now)} of ${whole(model.health.max)} HP`"
        />
      </div>
      <p v-for="note in model.notes" :key="note" class="note">{{ note }}</p>
    </div>

    <div v-if="model.points" class="purse" :class="{ full: model.points.count }">
      <p class="purse-count"><span>Skill Points</span> <b>{{ whole(model.points.count) }}</b></p>
      <button
        v-if="model.points.assign"
        :class="model.points.count ? 'primary' : 'key'"
        type="button"
        :disabled="!model.points.assign.enabled"
        @click="model.points.assign.press()"
      >
        {{ model.points.assign.label }}
      </button>
      <p v-for="fact in model.spare" :key="fact.label" class="spare">
        <span>{{ fact.label }}</span> {{ fact.value }}
      </p>
    </div>
  </section>
</template>
