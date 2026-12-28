import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { world, worlds } from '../../src/features/items/worlds'
import { station } from '../../src/features/shell/stations'
import { Changes } from '../../src/integration/dom'
import { drawGlyph } from '../../src/integration/draw'
import { layers, tones } from '../../src/ui/glyph'
import SolidGlyph from '../../src/ui/SolidGlyph.vue'

// Every verified destination in adapters/game-shell.ts. A new one needs a mark of its own.
const activities = [
  'Room Travel',
  'Equipment',
  'Party',
  'Character',
  'Faction',
  'Credits',
  'Market',
  'Members',
  'Rules',
  'Community',
  'Chat',
  'Ships',
  'Vehicles',
  'Items',
  'Droids',
  'Stations',
  'Facilities',
  'NPCs',
  'Creatures',
  'Raw Materials',
  'Messages',
  'Events',
]
const controls = ['Navigate', 'Log', 'Menu', 'Page']

const art = [...activities, ...controls].map((label) => {
  const glyph = station(label)
  if (!glyph) throw new Error('Missing a glyph for ' + label)
  return { label, glyph }
})
const family = [
  ...art,
  ...worlds.map((glyph, index) => ({ label: 'place ' + String(index + 1), glyph })),
]

describe('glyph family', () => {
  it.each(family)('$label has every layer and a tone from the shared set', ({ glyph }) => {
    expect(tones).toContain(glyph.tone)
    for (const layer of layers) {
      // Only paths on the shared grid. A mark never brings its own color or an image.
      expect(glyph[layer]).toMatch(/^M[\d\sA-Za-z.,-]+$/u)
      expect(glyph[layer].length).toBeGreaterThan(8)
    }
  })

  it('gives every activity and every place its own silhouette', () => {
    expect(new Set(family.map(({ glyph }) => glyph.base)).size).toBe(family.length)
    expect(station('Unknown activity')).toBeUndefined()
  })

  it('tells the first places on a page apart by color as well as shape', () => {
    expect(new Set(worlds.slice(0, 4).map(({ tone }) => tone)).size).toBe(4)
    // A page with more places than emblems starts over instead of losing its marks.
    expect(world(worlds.length + 1)).toBe(world(1))
  })

  it.each(family)('$label looks the same in game markup and in our own', ({ glyph }) => {
    const changes = new Changes()
    const native = drawGlyph(glyph, changes)
    const own = mount(SolidGlyph, { props: { art: glyph } })
    const drawn = own.get('svg').element
    const paths = (root: Element) =>
      Array.from(root.querySelectorAll('path'), (path) => path.getAttribute('d'))
    expect(paths(native)).toEqual(paths(drawn))
    expect(paths(native)).toHaveLength(layers.length)
    for (const svg of [native, drawn]) {
      expect(svg.getAttribute('data-meridian-tone')).toBe(glyph.tone)
      expect(svg.hasAttribute('data-meridian-flare')).toBe(!!glyph.flare)
      expect(svg.getAttribute('aria-hidden')).toBe('true')
    }
    own.unmount()
    changes.close()
  })
})
