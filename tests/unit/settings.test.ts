// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { acceptsOrigin, getView, isRequest, openLog } from '../../src/settings/messages'
import { defaults, inactive, readPreferences, sameInterface } from '../../src/settings/model'
import { preferences } from '../../src/settings/store'

beforeEach(() => {
  fakeBrowser.reset()
})

describe('extension settings', () => {
  it('distinguishes a first run from invalid data and never forwards unknown fields', () => {
    expect(readPreferences(null)).toEqual(defaults)
    for (const raw of [undefined, 'enabled', { enabled: true }, { ...defaults, tools: 1 }]) {
      expect(readPreferences(raw)).toEqual(inactive)
    }
    expect(readPreferences({ ...defaults, unexpected: 'extra text' })).toEqual(defaults)
  })

  it('keeps legacy switches and writes the default theme only when a preference changes', async () => {
    const legacy = { enabled: false, redesign: true, tools: false }
    await fakeBrowser.storage.local.set({ preferences: legacy })
    const rest = { theme: 'nightwatch', layout: 'places', figure: 'man' }
    expect(await preferences.get()).toEqual({ ...legacy, ...rest })
    expect(await fakeBrowser.storage.local.get('preferences')).toEqual({ preferences: legacy })
    await preferences.set('enabled', true)
    expect(await fakeBrowser.storage.local.get('preferences')).toEqual({
      preferences: { ...legacy, enabled: true, ...rest },
    })
  })

  it('keeps a theme saved under its former name and stores the new one on the next change', async () => {
    const saved = { ...defaults, redesign: false, theme: 'sounding' }
    await fakeBrowser.storage.local.set({ preferences: saved })
    expect(await preferences.get()).toEqual({ ...saved, theme: 'nightwatch' })
    expect(await fakeBrowser.storage.local.get('preferences')).toEqual({ preferences: saved })
    await preferences.set('tools', false)
    expect(await fakeBrowser.storage.local.get('preferences')).toEqual({
      preferences: { ...saved, tools: false, theme: 'nightwatch' },
    })
  })

  it('defaults an invalid theme without accepting malformed switches', () => {
    const saved = { ...defaults, redesign: false }
    for (const theme of ['system', true, null, ['daywatch']]) {
      expect(readPreferences({ ...saved, theme })).toEqual(saved)
    }
    for (const key of ['enabled', 'redesign', 'tools']) {
      expect(readPreferences({ ...saved, theme: 'daywatch', [key]: 'true' })).toEqual(inactive)
    }
  })

  it('merges concurrent theme and switch changes and respects subscriptions until cleanup', async () => {
    const changed = vi.fn()
    const stop = preferences.watch(changed)
    await Promise.all([
      preferences.set('tools', false),
      preferences.set('theme', 'daywatch'),
      preferences.set('redesign', false),
    ])
    expect(await preferences.get()).toEqual({
      enabled: true,
      redesign: false,
      tools: false,
      theme: 'daywatch',
      layout: 'places',
      figure: 'man',
    })
    expect(changed).toHaveBeenCalledTimes(3)
    stop()
    await preferences.set('enabled', false)
    expect(changed).toHaveBeenCalledTimes(3)
  })

  it('keeps the figure without asking open tabs to start over', async () => {
    const before = await preferences.get()
    expect(before.figure).toBe('man')
    const after = await preferences.set('figure', 'woman')
    expect(after.figure).toBe('woman')
    expect(sameInterface(before, after)).toBe(true)
    expect(readPreferences({ ...defaults, figure: 'other' })).toEqual(defaults)
  })

  it('keeps the item layout without asking open tabs to start over', async () => {
    const changed = vi.fn()
    const stop = preferences.watch(changed)
    const listed = await preferences.set('layout', 'list')
    expect(listed.layout).toBe('list')
    expect(sameInterface(listed, defaults)).toBe(true)
    const eclipse = await preferences.set('theme', 'eclipse')
    expect(sameInterface(eclipse, listed)).toBe(false)
    expect(changed).toHaveBeenCalledTimes(2)
    expect((await preferences.get()).layout).toBe('list')
    expect(readPreferences({ ...defaults, layout: 'shelves' })).toEqual(defaults)
    stop()
  })

  it('does not replace settings with defaults after a failed read or write', async () => {
    const saved = await preferences.set('tools', false)
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValueOnce(new Error('Read failed'))
    await expect(preferences.set('enabled', false)).rejects.toThrow('Read failed')
    vi.spyOn(fakeBrowser.storage.local, 'set').mockRejectedValueOnce(new Error('Write failed'))
    await expect(preferences.set('redesign', false)).rejects.toThrow('Write failed')
    expect(await preferences.get()).toEqual(saved)
  })
})

describe('messages between the game and extension', () => {
  it('accepts just the approved commands, without page data', () => {
    expect(isRequest({ type: 'meridian:preferences' })).toBe(true)
    expect(isRequest({ type: 'meridian:log' })).toBe(true)
    expect(isRequest({ type: 'meridian:layout-list' })).toBe(true)
    expect(isRequest({ type: 'meridian:layout-places' })).toBe(true)
    expect(isRequest({ type: 'meridian:figure-woman' })).toBe(true)
    expect(isRequest({ type: 'meridian:figure-man' })).toBe(true)
    for (const message of [
      null,
      1,
      'meridian:log',
      { type: 'save' },
      { type: 'meridian:log', body: 'x' },
      { type: 'meridian:layout-list', items: 'x' },
      { type: 'meridian:layout-other' },
      { type: 'meridian:figure-other' },
      { type: 'meridian:figure-man', name: 'x' },
    ]) {
      expect(isRequest(message)).toBe(false)
    }
  })

  it('limits production senders to the HTTPS game origin', () => {
    expect(acceptsOrigin('https://www.swcombine.com/path?screen=inventory')).toBe(true)
    for (const url of [
      undefined,
      'invalid',
      'http://www.swcombine.com/',
      'https://www.swcombine.com:8443/',
      'https://www.swcombine.com.example.org/',
      'https://swcombine.com/',
      'blob:https://www.swcombine.com/example',
      'https://unrelated@www.swcombine.com/',
      'http://127.0.0.1:4173/',
      'http://127.0.0.1:4174/',
    ]) {
      expect(acceptsOrigin(url)).toBe(false)
    }
  })

  it('reads the copy in session storage without asking the background worker', async () => {
    const asked = vi.fn()
    fakeBrowser.runtime.onMessage.addListener(asked)
    await fakeBrowser.storage.session.set({ view: { ...defaults, theme: 'daywatch', extra: 1 } })
    expect(await getView()).toEqual({ ...defaults, theme: 'daywatch' })
    await fakeBrowser.storage.session.set({ view: { enabled: true } })
    expect(await getView()).toEqual(inactive)
    expect(asked).not.toHaveBeenCalled()
  })

  it('fails closed on absent settings and requires an explicit positive launch response', async () => {
    const responses: unknown[] = [null, { ...defaults, unrelated: 5 }, 'true', true]
    const requests: unknown[] = []
    fakeBrowser.runtime.onMessage.addListener((message: unknown, _sender, reply) => {
      requests.push(message)
      reply(responses.shift())
      return true
    })
    expect(await getView()).toEqual(inactive)
    expect(await getView()).toEqual(defaults)
    await expect(openLog()).rejects.toThrow()
    await expect(openLog()).resolves.toBeUndefined()
    expect(requests.at(-1)).toEqual({ type: 'meridian:log' })
  })
})
