import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { demoSettings } from '../../preview/demos'
import { detectFrame, readDestinations } from '../../src/adapters/game-shell'
import SettingsPanel from '../../src/features/settings/SettingsPanel.vue'
import { defaults, readPreferences } from '../../src/settings/model'

// These tests follow fixture links. No canvas is needed for the sample images.
vi.mock('../../preview/equipment', () => ({ illustration: () => 'sample.svg' }))
enableAutoUnmount(afterEach)
afterEach(() => {
  history.replaceState(null, '', '/')
})

describe('Eclipse', () => {
  it('saves the toolbar choice without changing switches and restores it on reopen', async () => {
    const store = demoSettings()
    await store.set('tools', false)
    const props = { store, openLog: () => Promise.resolve() }
    const panel = mount(SettingsPanel, { props, attachTo: document.body })
    await flushPromises()
    const selector = 'input[aria-label="Eclipse"]'
    panel.get<HTMLInputElement>(selector).element.click()
    await flushPromises()
    expect(readPreferences(await store.get())).toEqual({
      ...defaults,
      tools: false,
      theme: 'eclipse',
    })
    panel.unmount()
    const reopened = mount(SettingsPanel, { props })
    await flushPromises()
    expect(reopened.get<HTMLInputElement>(selector).element.checked).toBe(true)
    expect(document.documentElement.dataset.meridianTheme).toBe('eclipse')
  })

  it.each([
    ['/items.html', 'eclipse'],
    ['/native-items.html', null],
  ])('keeps the correct destination queries on %s', async (path, theme) => {
    history.replaceState(null, '', path + '?theme=eclipse')
    const { default: ItemFixture } = await import('../../preview/ItemFixture.vue')
    const page = mount(ItemFixture, { attachTo: document.body })
    const row = page.get('.inventory_entity_row')
    const links = row.findAll<HTMLAnchorElement>('a').map(({ element }) => new URL(element.href))
    expect(links.map((url) => url.searchParams.get('view'))).toEqual([
      '70100',
      'Survey scanner',
      'Aster Vale',
      '70100',
    ])
    for (const link of links) expect(link.searchParams.get('theme')).toBe(theme)

    const frame = detectFrame(document)
    if (!frame) throw new Error('Expected the fictional game frame')
    const equipment = () =>
      readDestinations(frame, 'fixtures', true).find(({ link }) => link.label === 'Equipment')
    const route = equipment()
    if (!route) throw new Error('Missing Equipment link')
    expect(new URL(route.link.href).searchParams.get('theme')).toBe(theme)
    expect(readDestinations(frame, 'verified', true)).toEqual([])
    route.element.search = '?view=Equipment&theme=eclipse&theme=daywatch'
    expect(equipment()).toBeUndefined()
    route.element.search = '?view=Equipment&theme=unknown'
    expect(equipment()).toBeUndefined()
  })
})
