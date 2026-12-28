<script setup lang="ts">
import StationMark from '../src/features/shell/StationMark.vue'
import { themes, type Theme } from '../src/settings/model'
import { useDocumentTheme } from '../src/settings/useDocumentTheme'
import BrandMark from '../src/ui/BrandMark.vue'
import { previewLink, previewTheme } from './theme'

useDocumentTheme(() => previewTheme)

interface Entry {
  mark: string
  name: string
  asks: string
  /** Left out for a page of the game, because items.html shows all of those. */
  page?: string
  query: string
  cases: Record<string, string>
}

// The same order as the game's menu.
const regions: { name: string; entries: Entry[] }[] = [
  {
    name: 'Your own things',
    entries: [
      {
        mark: 'Items',
        name: 'Items',
        asks: 'Where is it, is it fit for use, what will an action affect',
        query: '',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Notes',
        name: 'Personal Notes',
        asks: 'What did I want to remember',
        page: './log.html',
        query: '',
        cases: {},
      },
      {
        mark: 'Menu',
        name: 'Extension settings',
        asks: 'Turn Meridian off, or change its light',
        page: './settings.html',
        query: '',
        cases: {},
      },
    ],
  },
  {
    name: 'You',
    entries: [
      {
        mark: 'Character',
        name: 'Character',
        asks: 'How am I, what can I spend',
        query: 'view=Character',
        cases: {
          skilled: 'Many skills',
          spent: 'No points',
          hurt: 'Badly wounded',
          new: 'New character',
        },
      },
      {
        mark: 'Equipment',
        name: 'Equipment',
        asks: 'What goes here, and can I still carry it',
        query: 'view=Equipment',
        cases: { laden: 'Overloaded', dense: 'Full floor', empty: 'Nothing worn' },
      },
      {
        mark: 'Party',
        name: 'Party',
        asks: 'Who comes along, who stays behind and why',
        query: 'view=Party',
        cases: { full: 'No free slot', solo: 'Alone', dense: 'Large squad' },
      },
      {
        mark: 'NPC Control',
        name: 'NPC Control',
        asks: 'Who wears what, what is still free',
        query: 'view=NPC Control',
        cases: { one: 'One NPC', empty: 'Nobody' },
      },
    ],
  },
  {
    name: 'Personal inventory',
    entries: [
      {
        mark: 'Ships',
        name: 'Ships',
        asks: 'Where is it, is it sound, who flies it',
        query: 'entityType=Ships',
        cases: { dense: 'Large fleet', empty: 'Empty' },
      },
      {
        mark: 'Vehicles',
        name: 'Vehicles',
        asks: 'Where did I leave it, does it still run',
        query: 'entityType=Vehicles',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Droids',
        name: 'Droids',
        asks: 'Who looks after it, is it damaged',
        query: 'entityType=Droids',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'NPCs',
        name: 'NPCs',
        asks: 'Who works for me, and where',
        query: 'entityType=NPCs',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Creatures',
        name: 'Creatures',
        asks: 'Where is it, how is its health',
        query: 'entityType=Creatures',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Stations',
        name: 'Stations',
        asks: 'Who runs it, does it hold',
        query: 'entityType=Stations',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Facilities',
        name: 'Facilities',
        asks: 'Who runs it, where does it stand',
        query: 'entityType=Facilities',
        cases: { empty: 'Empty' },
      },
      {
        mark: 'Cities',
        name: 'Cities',
        asks: 'Do I govern one',
        query: 'entityType=Cities',
        cases: {},
      },
      {
        mark: 'Planets',
        name: 'Planets',
        asks: 'Do I govern one',
        query: 'entityType=Planets',
        cases: {},
      },
      {
        mark: 'Raw Materials',
        name: 'Raw Materials',
        asks: 'How much do I have, and where',
        query: 'entityType=RawMaterials',
        cases: { empty: 'Empty' },
      },
    ],
  },
  {
    name: 'Travel',
    entries: [
      {
        mark: 'Room Travel',
        name: 'Location',
        asks: 'Where am I, what is around me, how do I get out',
        query: 'view=Room Travel',
        cases: { dense: 'Large station', underway: 'Aboard a moving ship', empty: 'Nobody around' },
      },
      {
        mark: 'Ground Travel',
        name: 'Ground Travel',
        asks: 'Where am I out here, who is near, where do I walk',
        query: 'view=Ground Travel',
        cases: {
          walking: 'On the way',
          fight: 'Under fire',
          dense: 'Crowded',
          empty: 'Nobody around',
        },
      },
      {
        mark: 'Scanner',
        name: 'Scanner',
        asks: 'Who is out there, how strong, how far',
        query: 'view=Scanner',
        cases: { fight: 'Under fire', dense: 'Crowded', empty: 'Nobody around' },
      },
      {
        mark: 'Cockpit',
        name: 'Cockpit',
        asks: 'Where is this craft going, and what needs me next',
        query: 'view=Cockpit',
        cases: { ground: 'On the ground', docked: 'Docked' },
      },
      {
        mark: 'Travel Planner',
        name: 'Travel Planner',
        asks: 'Where to next, and by which map',
        query: 'view=Travel Planner',
        cases: { ground: 'On the ground', space: 'In space' },
      },
    ],
  },
  {
    name: 'Combat',
    entries: [
      {
        mark: 'Combat Events',
        name: 'Weapons Targeting',
        asks: 'Who can I shoot at, how strong are they, whom do I pick',
        query: 'view=Weapons Targeting',
        cases: { single: 'One group', dense: 'Crowded', empty: 'Nobody near' },
      },
      {
        mark: 'Combat Events',
        name: 'Weapons Overview',
        asks: 'What does my squad fire with, and who can fire now',
        query: 'view=Weapons Overview',
        cases: { dense: 'Large squad', unarmed: 'No weapon' },
      },
    ],
  },
  {
    name: 'Business',
    entries: [
      {
        mark: 'Market',
        name: 'Market',
        asks: 'What is on offer, and how much of it',
        query: 'view=Market',
        cases: { dense: 'Busy market', bids: 'With bids', empty: 'Nothing on offer' },
      },
      {
        mark: 'Production',
        name: 'Production',
        asks: 'What runs, until when, what stops it',
        query: 'view=Production',
        cases: { halted: 'Stopped', dense: 'Full line', empty: 'Empty' },
      },
      {
        mark: 'Vendors',
        name: 'Every other page',
        asks: 'The game’s own layout with room and color, here for Vendors',
        query: 'view=Vendors',
        cases: {},
      },
    ],
  },
  {
    name: 'Community',
    entries: [
      {
        mark: 'Messages',
        name: 'Messages',
        asks: 'What happened, what needs me',
        query: 'view=Messages',
        cases: { dense: 'Full mailbox', empty: 'Empty' },
      },
      {
        mark: 'Events',
        name: 'Events',
        asks: 'The same surface for five event lists',
        query: 'view=Events',
        cases: { read: 'Nothing new', dense: 'Nine days away', empty: 'Empty' },
      },
      {
        mark: 'Combat Events',
        name: 'Combat Events',
        asks: 'Who shot at me, where, what did it cost',
        query: 'view=Events&mode=combat',
        cases: { empty: 'Empty' },
      },
    ],
  },
]

function link({ page = './items.html', query }: Entry, theme: Theme, scenario?: string) {
  const params = new URLSearchParams(query)
  if (scenario) params.set('case', scenario)
  // The theme is always in the link, so a copied link looks the same for everyone.
  params.set('theme', theme)
  return page + '?' + params.toString()
}
</script>

<template>
  <main>
    <header>
      <BrandMark />
      <nav aria-label="Other previews">
        <a :href="previewLink('./gallery.html')">Component gallery</a>
        <a :href="previewLink('./ships.html')">Older ship study</a>
      </nav>
    </header>
    <h1>All screens</h1>
    <p>Every name, place and number here is invented, and changes are gone after a reload.</p>

    <section v-for="region in regions" :key="region.name">
      <h2>{{ region.name }}</h2>
      <ul>
        <li v-for="entry in region.entries" :key="entry.name">
          <StationMark :label="entry.mark" :size="34" />
          <div class="about">
            <h3>{{ entry.name }}</h3>
            <p>{{ entry.asks }}</p>
          </div>
          <div class="watches">
            <a
              v-for="theme in themes"
              :key="theme.value"
              :href="link(entry, theme.value)"
              :data-watch="theme.value"
              ><span class="spoken">{{ entry.name }} in </span>{{ theme.label }}</a
            >
          </div>
          <div class="cases">
            <a
              v-for="(label, scenario) in entry.cases"
              :key="scenario"
              :href="link(entry, previewTheme, String(scenario))"
              ><span class="spoken">{{ entry.name }}: </span>{{ label }}</a
            >
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
main {
  max-width: 1180px;
  margin-inline: auto;
  padding: 28px clamp(16px, 4vw, 48px) 64px;
}

header,
nav,
.watches,
.cases {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

header {
  justify-content: space-between;
  gap: 12px 32px;
}

nav {
  gap: 8px 22px;
}

h1 {
  margin-block: 34px 6px;
  font-size: 30px;
  letter-spacing: -0.03em;
}

h2 {
  margin-block: 34px 6px;
  font-size: 18px;
}

h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 580;
}

p {
  color: var(--m-soft);
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
  border-block-start: 1px solid var(--m-rule);
}

li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto minmax(0, 250px);
  gap: 10px 20px;
  align-items: center;
  padding-block: 13px;
  border-block-end: 1px solid var(--m-rule);
}

.about p {
  font-size: 14px;
  color: var(--m-dim);
}

.watches {
  gap: 8px;
}

.watches a {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding-inline: 14px;
  border-radius: var(--m-key-round);
  box-shadow: var(--m-key-rim);
  font-size: 14px;
  font-weight: 560;
  text-decoration: none;
}

/* Each link has the colors of the theme that it opens. */
[data-watch='nightwatch'] {
  background: #112130;
  color: #86dfc7;
}

[data-watch='daywatch'] {
  background: #fff;
  color: #076a66;
}

[data-watch='eclipse'] {
  background: #151618;
  color: #a9aeff;
}

:focus-visible {
  outline: 2px solid var(--m-accent);
  outline-offset: 3px;
}

.cases {
  gap: 4px 16px;
  font-size: 14px;
}

.cases a {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
}

.spoken {
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  white-space: nowrap;
}

.watches,
.cases {
  position: relative;
}

.watches a:hover {
  box-shadow: var(--m-key-rim-lit);
  filter: brightness(1.12);
}

.watches a:active {
  box-shadow: var(--m-key-down);
}

@media (width < 900px) {
  li {
    grid-template-columns: 34px minmax(0, 1fr);
  }

  .watches,
  .cases {
    grid-column: 2;
  }

  .cases a {
    min-height: 44px;
  }
}
</style>
