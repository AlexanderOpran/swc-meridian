import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { Item } from '../../src/features/items/model'
import type { Destination } from '../../src/features/shell/directory'
import GameHeader from '../../src/features/shell/GameHeader.vue'
import { place } from './gear'

const equipment: Destination = {
  group: 'Control',
  label: 'Equipment',
  href: '/equipment',
  current: true,
}

function header(extra: { items?: Item[]; links?: Destination[]; mode?: 'compact' | 'spine' } = {}) {
  return mount(GameHeader, {
    attachTo: document.body,
    props: { links: [equipment], opening: false, failed: false, tools: true, ...extra },
  })
}

function item(key: number, name: string, selected = false): Item {
  return {
    key,
    name,
    type: 'Rebreather',
    notes: [],
    status: [],
    location: place('Dock 3', 'Ember Quay'),
    artwork: false,
    selected,
  }
}

describe('game header feedback', () => {
  it('keeps the original search when opening the notes fails or tools become unavailable', async () => {
    const wrapper = header()
    try {
      await wrapper.get('.navigate').trigger('click')
      await wrapper.get('input').setValue('equip')
      const log = wrapper.get('.flight-log')
      await log.trigger('click')
      expect(wrapper.emitted('log')).toHaveLength(1)
      await wrapper.setProps({ opening: true })
      expect(log.attributes('aria-busy')).toBe('true')
      expect(log.text()).toContain('Opening')
      await wrapper.setProps({ opening: false, failed: true })
      const failure = wrapper.get('[role="alert"]')
      expect(failure.text()).toContain('browser toolbar')
      expect(failure.element.nextElementSibling).toBe(wrapper.get('.directory').element)
      await wrapper.setProps({ tools: false, failed: false })
      expect(wrapper.find('.flight-log').exists()).toBe(false)
      expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('equip')
    } finally {
      wrapper.unmount()
    }
  })

  it('lets a text composition finish before handing focus to a destination', async () => {
    const wrapper = header()
    try {
      await wrapper.get('.navigate').trigger('click')
      const input = wrapper.get('input').element
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
      )
      expect(document.activeElement).toBe(input)
      await wrapper.get('input').trigger('keydown', { key: 'Enter' })
      expect(document.activeElement).toBe(wrapper.get('.directory a').element)
      await wrapper.get('.directory a').trigger('keydown', { key: 'Escape' })
      expect(document.activeElement).toBe(wrapper.get('.navigate').element)
    } finally {
      wrapper.unmount()
    }
  })

  it('puts an item whose name starts with the words before a menu that only contains them', async () => {
    const wrapper = header({ items: [item(1, 'Deepwell'), item(2, 'Equinox')] })
    try {
      await wrapper.get('.navigate').trigger('click')
      const input = wrapper.get('input')
      const lit = () => wrapper.findAll('.lit-result').map((result) => result.text())
      await input.setValue('ember')
      // No menu and no item has the word in its name, so the place itself comes first.
      expect(lit()).toEqual([expect.stringMatching(/^Ember Quay.*Go there/s)])
      await input.setValue('equi')
      // Two starts of a word. The menu keeps its place.
      expect(lit()).toEqual([expect.stringContaining('Equipment')])
      expect(wrapper.find('.directory-items button').text()).toContain('Equinox')
      await input.setValue('equin')
      await input.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('locate')).toEqual([[2]])
    } finally {
      wrapper.unmount()
    }
  })

  it('clears a search with its own button and returns to the field', async () => {
    const wrapper = header()
    try {
      await wrapper.get('.navigate').trigger('click')
      expect(wrapper.find('.clear-search').exists()).toBe(false)
      const input = wrapper.get<HTMLInputElement>('input')
      await input.setValue('nowhere')
      const clear = wrapper.get<HTMLButtonElement>('.clear-search')
      expect(clear.attributes('aria-label')).toBe('Clear search')
      clear.element.focus()
      await clear.trigger('click')
      expect(input.element.value).toBe('')
      expect(document.activeElement).toBe(input.element)
      expect(wrapper.find('.clear-search').exists()).toBe(false)
      expect(wrapper.get('.directory a').text()).toContain('Equipment')
    } finally {
      wrapper.unmount()
    }
  })

  it('says which items are selected and what Enter does to the result in focus', async () => {
    const wrapper = header({ items: [item(1, 'Deepwell', true), item(2, 'Gannet')] })
    try {
      await wrapper.get('.navigate').trigger('click')
      await wrapper.get('input').setValue('e')
      const enter = () =>
        wrapper
          .findAll('.directory-hint span')
          .map((key) => key.text())
          .find((text) => text.startsWith('Enter'))
      const [checked, plain] = wrapper.findAll('[aria-label="Items on this page"] button')
      expect(checked?.text()).toMatch(/Deepwell.*Dock 3, Ember Quay.*Selected.*Inspect/s)
      expect(checked?.find('.item-selected svg').exists()).toBe(true)
      expect(plain?.text()).toContain('Inspect')
      expect(plain?.text()).not.toContain('Selected')
      expect(enter()).toMatch(/Open$/)
      await wrapper.get('.directory a').trigger('focusin')
      expect(enter()).toMatch(/Open$/)
      await plain?.trigger('focusin')
      expect(enter()).toMatch(/Inspect$/)
      await plain?.trigger('click')
      expect(wrapper.emitted('locate')).toEqual([[2]])
    } finally {
      wrapper.unmount()
    }
  })

  it('names the current activity beside the crest and falls back to the wordmark', async () => {
    const wrapper = header({ mode: 'compact' })
    try {
      expect(wrapper.get('.brand .activity').text()).toBe('Equipment')
      await wrapper.setProps({
        links: [{ group: 'Personal inventory', label: 'Ships', href: '/ships', current: true }],
      })
      expect(wrapper.get('.brand .activity').text()).toBe('Personal inventory')
      await wrapper.setProps({ links: [{ ...equipment, current: false }] })
      expect(wrapper.get('.brand').text()).toBe('Meridian')
    } finally {
      wrapper.unmount()
    }
  })

  it('names a page that no menu leads to after its title, without a menu of its own', () => {
    const title = document.title
    document.title = '::Shipyard - Star Wars Combine::'
    const wrapper = header({ links: [{ ...equipment, current: false }], mode: 'spine' })
    try {
      const place = wrapper.get('.activity-name')
      expect(place.text()).toBe('Shipyard')
      expect(place.find('svg').exists()).toBe(true)
      expect(wrapper.find('[aria-label="Game activities"]').exists()).toBe(false)
      // The rail beside the bar already shows the crest.
      expect(wrapper.find('.crest').exists()).toBe(false)
    } finally {
      wrapper.unmount()
      document.title = title
    }
  })
})
