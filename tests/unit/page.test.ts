import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectNavigation } from '../../src/adapters/navigation'
import { detectInventory } from '../../src/adapters/ship-inventory'
import { createSurface } from '../../src/integration/dom'
import { connectPage } from '../../src/integration/page'
import { defaults, inactive, type Preferences } from '../../src/settings/model'

const navigation = `<nav aria-label="Game">
  <a href="/overview">Overview</a><a href="/inventory" aria-current="page">Inventory</a>
</nav>`

// Put Hull before Cargo so hardcoded column indexes would give the wrong reading.
function ship(id: number, name: string) {
  return `<tr>
    <td><input type="checkbox" name="ships" value="${id}"></td>
    <td><strong>${name}</strong> <small>Courier</small></td>
    <td><b>Mora</b> <small>1, 2</small></td>
    <td>94%</td><td>32 t</td><td>Docked</td>
  </tr>`
}

const inventory = `<main><h1>Ship inventory</h1><form>
  <table>
    <thead><tr><th>Select</th><th>Ship</th><th>System</th><th>Hull</th><th>Cargo</th><th>Status</th></tr></thead>
    <tbody>${ship(1, 'Delta')}${ship(2, 'Windward')}</tbody>
  </table>
  <label>Group name<input name="group"></label>
</form></main>`

function find<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const item = root.querySelector<T>(selector)
  if (!item) throw new Error('Missing fixture element ' + selector)
  return item
}

function panel(name: string) {
  const root = find('meridian-' + name).shadowRoot
  if (!root) throw new Error('Missing shadow root for ' + name)
  return root
}

let disconnect: (() => void) | undefined
function stop() {
  disconnect?.()
  disconnect = undefined
}
afterEach(() => {
  stop()
  document.body.replaceChildren()
})

function connect(settings: Preferences = defaults, compact = false) {
  const media = window.matchMedia(compact ? 'all' : 'not all')
  vi.spyOn(window, 'matchMedia').mockReturnValue(media)
  const open = vi.fn<() => Promise<void>>()
  const surface = createSurface('meridian-deck', '')
  const activate = () => {
    disconnect = connectPage(surface, settings, open, 'fixtures')
  }
  activate()
  return { activate, open }
}

describe('safe detection', () => {
  it('leaves even a perfect match for an unverified example untouched in the game', async () => {
    document.body.innerHTML = navigation + inventory
    const surface = createSurface('meridian-deck', '')
    disconnect = connectPage(surface, defaults, () => Promise.resolve())
    await flushPromises()
    expect(detectInventory(document)).not.toBeNull()
    expect(detectNavigation(document)).not.toBeNull()
    expect(
      document.querySelector('meridian-deck, [data-meridian-ui], [data-meridian-owned]'),
    ).toBeNull()
  })

  it.each([
    ['unknown page', '<main><h1>Star chart</h1></main>'],
    ['second inventory', inventory + inventory],
    ['missing column', inventory.replace('<th>Cargo</th>', '')],
    ['ambiguous column', inventory.replace('Cargo', 'Hull')],
    ['merged cells', inventory.replace('<td>32 t', '<td colspan="2">32 t')],
    ['ambiguous checkbox', inventory.replace('<td><input', '<td><input type="checkbox"><input')],
    ['missing identity', inventory.replace('value="1"', '')],
    ['duplicate identity', inventory.replace('value="2"', 'value="1"')],
    ['nested table', inventory.replace('32 t', '<table></table>')],
  ])('leaves the native page unchanged for %s', (_reason, markup) => {
    document.body.innerHTML = markup
    const original = document.body.innerHTML
    expect(detectInventory(document)).toBeNull()
    connect()
    expect(document.body.innerHTML).toBe(original)
    expect(document.documentElement.hasAttribute('data-meridian-ui')).toBe(false)
  })

  it('recognizes only unique, local destinations with one current page', () => {
    document.body.innerHTML = navigation
    const link = find('a')
    expect(detectNavigation(document)?.links.map((entry) => entry.destination)).toEqual([
      'overview',
      'inventory',
    ])
    for (const href of ['//example.org/', 'javascript:void(0)', 'data:text/plain,x']) {
      link.setAttribute('href', href)
      expect(detectNavigation(document)).toBeNull()
    }
    link.setAttribute('href', '/overview')
    link.setAttribute('aria-current', 'page')
    expect(detectNavigation(document)).toBeNull()
    link.removeAttribute('aria-current')
    link.textContent = 'Inventory'
    expect(detectNavigation(document)).toBeNull()
  })
})

describe('reversible page integration', () => {
  it('keeps inspection and filter scope independent of native multi-selection', async () => {
    document.body.innerHTML = navigation + inventory
    const check = find<HTMLInputElement>('tbody input')
    const nativeChange = vi.fn()
    check.addEventListener('change', nativeChange)
    const { open } = connect()
    const inspect = find('[aria-label="Inspect Windward"]')
    check.click()
    inspect.click()
    await flushPromises()
    expect(find('h2', panel('inspector')).textContent).toBe('Windward')
    expect(find('dl', panel('inspector')).textContent).toContain('Cargo32 t')
    expect(new FormData(find<HTMLFormElement>('form')).getAll('ships')).toEqual(['1'])
    expect(nativeChange).toHaveBeenCalledOnce()
    find('button', panel('deck')).click()
    expect(open).not.toHaveBeenCalled()

    const query = find<HTMLInputElement>('input[type=search]', panel('filters'))
    query.value = 'wind'
    query.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(find('[role=status]', panel('filters')).textContent).toContain('1 selected (1 hidden)')
    expect(check.checked).toBe(true)
    find('tbody tr:last-child input').click()
    await flushPromises()
    find('button[aria-pressed=false]', panel('filters')).click()
    await flushPromises()
    expect(query.value).toBe('')
    expect(new FormData(find<HTMLFormElement>('form')).getAll('ships')).toEqual(['1', '2'])
    find<HTMLFormElement>('form').reset()
    await flushPromises()
    expect(find('[role=status]', panel('filters')).textContent).not.toContain('selected')
  })

  it('returns to the originating button and scroll position after compact inspection', async () => {
    document.body.innerHTML = inventory
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(375)
    vi.spyOn(window, 'scrollX', 'get').mockReturnValue(12)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    connect(defaults, true)
    const detail = panel('inspector')
    // jsdom includes the UA rule that hides popovers but lacks showPopover().
    // Simulate only its visibility here. Chromium exercises the actual top layer.
    if (!('showPopover' in HTMLElement.prototype)) {
      const style = document.createElement('style')
      style.textContent = '[popover] { display: block }'
      detail.append(style)
    }
    const trigger = find('[aria-label="Inspect Delta"]')
    trigger.click()
    await flushPromises()
    expect(detail.activeElement?.textContent).toContain('Back to ships')
    find('[aria-label="Next ship"]', detail).click()
    await flushPromises()
    expect(find('[aria-label="Inspect Windward"]').getAttribute('aria-current')).toBe('true')
    expect(find('h2', detail).textContent).toBe('Windward')
    expect(find('main > h1').textContent).toBe('Ship inventory')
    find('input[name=group]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    await flushPromises()
    expect(detail.querySelector('h2')).not.toBeNull()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.activeElement).toBe(trigger)
    expect(scroll).toHaveBeenLastCalledWith({ top: 375, left: 12, behavior: 'instant' })
  })

  it('handles partial changes without replacing unaffected rows and backs off on ambiguity', async () => {
    document.body.innerHTML = inventory
    connect()
    expect(panel('inspector').querySelector('aside')).toBeNull()
    find('[aria-label="Inspect Delta"]').click()
    await flushPromises()
    expect(find('aside', panel('inspector')).textContent).toContain('Docked')
    const retained = find('[aria-label="Inspect Windward"]')
    const body = find('tbody')
    const status = find('td[data-meridian-cell=status]')
    status.innerHTML = '<strong>Hull damage</strong>'
    body.insertAdjacentHTML('beforeend', ship(3, 'Beacon'))
    await flushPromises()
    expect(find('[aria-label="Inspect Windward"]')).toBe(retained)
    expect(document.querySelectorAll('[aria-label="Inspect Beacon"]')).toHaveLength(1)
    expect(status.hasAttribute('data-meridian-warning')).toBe(true)
    expect(find('aside', panel('inspector')).textContent).toContain('Hull damage')
    const added = find<HTMLInputElement>('tr:last-child input', body)
    added.value = '1'
    await flushPromises()
    expect(document.querySelector('meridian-filters')).toBeNull()
    expect(document.querySelector('[data-meridian-owned]')).toBeNull()
    added.closest('tr')?.remove()
    await flushPromises()
    expect(document.querySelectorAll('tbody button')).toHaveLength(2)
  })

  it('restores native markup and values, releases observers, and safely remounts', async () => {
    document.body.innerHTML = navigation + inventory
    const field = find<HTMLInputElement>('input[name=group]')
    field.value = 'Unsubmitted group'
    const original = document.body.innerHTML
    const { activate } = connect()
    const stale = find('[aria-label="Inspect Windward"]')
    stop()
    expect(document.body.innerHTML).toBe(original)
    expect(document.head.querySelector('style[data-meridian-owned]')).toBeNull()
    expect(find('input[name=group]')).toBe(field)
    expect(field.value).toBe('Unsubmitted group')
    stale.click()
    find('tbody').insertAdjacentHTML('beforeend', ship(3, 'Beacon'))
    find('h1').textContent = 'Ship inventory'
    await flushPromises()
    expect(document.body.querySelector('[data-meridian-owned], [data-meridian-detail]')).toBeNull()
    activate()
    expect(document.querySelectorAll('meridian-deck')).toHaveLength(1)
    expect(document.querySelectorAll('tbody button')).toHaveLength(3)
  })

  it('deactivates on a sign-in screen and handles a replaced navigation bar', async () => {
    document.body.innerHTML = navigation + inventory
    connect()
    find('nav').outerHTML = navigation.replace('/overview', 'https://example.org/')
    await flushPromises()
    expect(document.querySelector('nav [data-meridian-destination]')).toBeNull()
    expect(document.querySelectorAll('meridian-deck')).toHaveLength(1)
    document.body.insertAdjacentHTML('beforeend', '<input type="password">')
    await flushPromises()
    expect(document.querySelector('[data-meridian-owned], meridian-deck')).toBeNull()
  })

  it('withdraws navigation when the game changes its identity in place', async () => {
    document.body.innerHTML = navigation
    connect()
    const nav = find('nav')
    expect(nav.querySelector('meridian-brand')).not.toBeNull()
    nav.setAttribute('aria-label', 'Other')
    await flushPromises()
    expect(nav.querySelector('meridian-brand')).toBeNull()
  })

  it.each([
    ['new footer', () => find<HTMLTableElement>('table').createTFoot()],
    ['extra header row', () => find<HTMLTableSectionElement>('thead').insertRow()],
    [
      'nested table',
      () => find('td[data-meridian-cell=cargo]').append(document.createElement('table')),
    ],
    ['password field', () => find('input[name=group]').setAttribute('type', 'password')],
  ] as const)('withdraws enhancement after a partial change (%s)', async (_label, change) => {
    document.body.innerHTML = inventory
    connect()
    expect(document.querySelector('meridian-filters')).not.toBeNull()
    change()
    await flushPromises()
    expect(document.querySelector('meridian-filters')).toBeNull()
  })

  it.each([
    [inactive, false, false],
    [{ ...defaults, redesign: false }, true, false],
    [{ ...defaults, tools: false }, false, true],
  ] as const)('respects %o on first mount', (settings, tools, redesign) => {
    document.body.innerHTML = navigation + inventory
    connect(settings)
    const deck = document.querySelector('meridian-deck')?.shadowRoot
    expect(!!deck?.querySelector('button')).toBe(tools)
    expect(!!document.querySelector('meridian-filters')).toBe(redesign)
  })
})
