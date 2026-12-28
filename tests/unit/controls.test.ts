import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { demoSettings } from '../../preview/demos'
import InventoryTools from '../../src/features/inventory/InventoryTools.vue'
import ShipInspector from '../../src/features/inventory/ShipInspector.vue'
import { allShips, project, type Ship } from '../../src/features/inventory/model'
import SettingsPanel from '../../src/features/settings/SettingsPanel.vue'

const lead: Ship = {
  key: 'first',
  name: 'Sandbar',
  model: 'Courier',
  system: 'Mora',
  position: '7, 9',
  cargo: '35 t',
  hull: '98%',
  status: 'Docked',
  artwork: true,
  warning: false,
  selected: true,
}
const escort = { ...lead, key: 'second', name: 'Harbor', status: 'Hull damage', warning: true }

describe('inventory controls', () => {
  it('exposes hidden selections and emits filters without mutating the parent view', async () => {
    const filters = { ...allShips, query: 'sand' }
    const view = project([lead, escort], filters, lead.key, false)
    const tools = mount(InventoryTools, { props: { view } })
    expect(tools.get('[role="status"]').text()).toContain('2 selected (1 hidden)')
    await tools.get('input').setValue('Mora')
    await tools.get('select').setValue(escort.status)
    await tools.get('[aria-pressed="false"]').trigger('click')
    expect(tools.emitted('filter')).toEqual([
      [{ ...allShips, query: 'Mora' }],
      [{ ...filters, status: escort.status }],
      [{ ...allShips, compare: true }],
    ])
    expect(view.filters.query).toBe('sand')
    tools.unmount()
  })

  it('distinguishes an empty inventory from a filter with no results', async () => {
    const tools = mount(InventoryTools, { props: { view: project([], allShips, null, false) } })
    expect(tools.text()).toContain('No ships in this inventory')
    expect(tools.find('input').exists()).toBe(false)
    await tools.setProps({ view: project([lead], { ...allShips, query: 'unknown' }, null, true) })
    expect(tools.text()).toContain('No ships match')
    await tools.get('button').trigger('click')
    expect(tools.emitted('filter')).toEqual([[allShips]])
    tools.unmount()
  })

  it('emits inspector intent, keeps page text inert and releases artwork on change and unmount', async () => {
    const cleanup = vi.fn()
    const paint = vi.fn(() => cleanup)
    const named = { ...escort, name: '<img src=x>' }
    const pane = mount(ShipInspector, {
      props: {
        ship: lead,
        ships: [lead, named],
        compact: false,
        tools: true,
        opening: false,
        failed: false,
        paint,
      },
    })
    const previous = pane.get<HTMLButtonElement>('[aria-label="Previous ship"]')
    const next = pane.get<HTMLButtonElement>('[aria-label="Next ship"]')
    expect(previous.element.disabled).toBe(true)
    await next.trigger('click')
    await pane.setProps({ ship: named })
    expect(next.element.disabled).toBe(true)
    expect(pane.get('h2').text()).toBe(named.name)
    expect(pane.find('img').exists()).toBe(false)
    expect(pane.text()).toContain(escort.status)
    expect(cleanup).toHaveBeenCalledOnce()
    await previous.trigger('click')
    await pane.get('button[aria-busy]').trigger('click')
    await pane.get('[aria-label="Close details"]').trigger('click')
    expect(pane.emitted('step')).toEqual([[1], [-1]])
    expect(pane.emitted('log')?.[0]?.[0]).toBeInstanceOf(MouseEvent)
    expect(pane.emitted('close')).toEqual([[]])
    pane.unmount()
    expect(cleanup).toHaveBeenCalledTimes(2)
  })
})

describe('toolbar popup', () => {
  it('keeps the chosen theme checked when its storage notification arrives before the write resolves', async () => {
    const store = demoSettings()
    let notify: (() => void) | undefined
    vi.spyOn(store, 'watch').mockImplementation((listener) => {
      notify = listener
      return () => {
        notify = undefined
      }
    })
    const panel = mount(SettingsPanel, {
      attachTo: document.body,
      props: { store, openLog: () => Promise.resolve() },
    })
    await flushPromises()
    const day = panel.get<HTMLInputElement>('input[aria-label="Daywatch"]').element
    type Saved = Awaited<ReturnType<typeof store.get>>
    let finishRefresh: ((value: Saved) => void) | undefined
    const refresh = new Promise<Saved>((resolve) => {
      finishRefresh = resolve
    })
    vi.spyOn(store, 'get').mockReturnValueOnce(refresh)
    day.click()
    notify?.()
    await flushPromises()
    expect(day.checked).toBe(true)
    expect(day.matches(':disabled')).toBe(true)
    finishRefresh?.({ ...(await store.get()), tools: false })
    await flushPromises()
    expect(day.checked).toBe(true)
    expect(day.matches(':disabled')).toBe(false)
    expect(panel.get('[aria-label="Personal Notes"]').attributes('aria-checked')).toBe('false')
    panel.unmount()
  })

  it('restores keyboard focus lost during a write without stealing it from another control', async () => {
    const panel = mount(SettingsPanel, {
      attachTo: document.body,
      props: { store: demoSettings(), openLog: () => Promise.resolve() },
    })
    await flushPromises()
    const day = panel.get<HTMLInputElement>('input[aria-label="Daywatch"]').element
    day.focus()
    day.click()
    await nextTick()
    expect(day.matches(':disabled')).toBe(true)
    day.blur() // Simulate Chromium moving focus to the body when the fieldset is disabled.
    await flushPromises()
    expect(document.activeElement).toBe(day)
    const tools = panel.get<HTMLButtonElement>('[aria-label="Personal Notes"]').element
    tools.focus()
    tools.click()
    await nextTick()
    const main = panel.get<HTMLElement>('main').element
    main.tabIndex = -1
    main.focus()
    await flushPromises()
    expect(document.activeElement).toBe(main)
    panel.unmount()
  })

  it('uses the saved theme, rolls back a failed radio change, and cleans up on unmount', async () => {
    const root = document.documentElement
    const previous = root.dataset.meridianTheme
    const store = demoSettings()
    await store.set('theme', 'daywatch')
    const set = vi.spyOn(store, 'set').mockRejectedValueOnce(new Error('Unavailable'))
    const panel = mount(SettingsPanel, {
      attachTo: document.body,
      props: { store, openLog: () => Promise.resolve() },
    })
    const dark = panel.get<HTMLInputElement>('input[aria-label="Nightwatch"]').element
    const light = panel.get<HTMLInputElement>('input[aria-label="Daywatch"]').element
    expect(panel.get('fieldset legend').text()).toBe('Theme')
    expect(dark.matches(':disabled')).toBe(true)
    await flushPromises()
    expect(root.dataset.meridianTheme).toBe('daywatch')
    expect(light.checked).toBe(true)
    dark.click()
    await flushPromises()
    expect(set).toHaveBeenCalledWith('theme', 'nightwatch')
    expect(panel.get('[role="alert"]').text()).toContain('wasn’t saved')
    expect(light.checked).toBe(true)
    expect(dark.checked).toBe(false)
    expect(root.dataset.meridianTheme).toBe('daywatch')
    dark.click()
    await flushPromises()
    expect(panel.find('[role="alert"]').exists()).toBe(false)
    expect(root.dataset.meridianTheme).toBe('nightwatch')
    expect(dark.checked).toBe(true)
    await panel.get('[role="switch"][aria-label$=" enabled"]').trigger('click')
    await flushPromises()
    expect(light.matches(':disabled')).toBe(true)
    expect(dark.checked).toBe(true)
    panel.unmount()
    expect(root.dataset.meridianTheme).toBe(previous)
  })

  it('restores a failed toggle, preserves subordinate choices, and reports launch failures', async () => {
    const store = demoSettings()
    const set = vi.spyOn(store, 'set').mockRejectedValueOnce(new Error('Unavailable'))
    const openLog = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('Unavailable'))
    const panel = mount(SettingsPanel, { props: { store, openLog } })
    const master = panel.get<HTMLButtonElement>('[role="switch"][aria-label$=" enabled"]')
    const tools = panel.get<HTMLButtonElement>('[aria-label="Personal Notes"]')
    const open = panel.get<HTMLButtonElement>('button.open')
    expect(master.element.disabled).toBe(true)
    await flushPromises()
    await tools.trigger('click')
    await flushPromises()
    expect(set).toHaveBeenCalledWith('tools', false)
    expect(panel.get('[role="alert"]').text()).toContain('wasn’t saved')
    expect(tools.attributes('aria-checked')).toBe('true')
    await master.trigger('click')
    await flushPromises()
    expect(tools.element.disabled).toBe(true)
    expect(open.element.disabled).toBe(true)
    await master.trigger('click')
    await flushPromises()
    expect(tools.attributes('aria-checked')).toBe('true')
    await open.trigger('click')
    await flushPromises()
    expect(panel.get('[role="alert"]').text()).toContain('open your notes')
    expect(open.element.disabled).toBe(false)
    panel.unmount()
  })
})
