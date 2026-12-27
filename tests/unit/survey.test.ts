import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { surveyScreen } from '../../scripts/survey-browser'
import { parseSurvey, runSurvey } from '../../scripts/survey'

// These tests must never resolve a real CLI session or consult an installed review build.
const cli = vi.hoisted(() =>
  vi.fn<(node: string, args: string[]) => { status: number; stdout: string }>(),
)
const stamp = vi.hoisted(() => vi.fn<() => string>())
vi.mock('node:child_process', () => ({ spawnSync: cli }))
vi.mock('node:fs', () => ({ readFileSync: stamp }))

const origin = 'https://www.swcombine.com'
const revision = '2026-01-02T03:04:05.000Z'
const inventory = '/members/inventory2/'
const vehicles = inventory + '?entityType=42'
const content = '<form><input value="Private input"></form><ul></ul>'
const fixture = `<div class="swc-grid swc-content">
  <div class="swc_header header_spacer_minwidth">
    <div class="header_topmenu"></div><div class="header_header">Private pilot</div>
    <div class="header_alertcontainer">Private alert</div>
  </div>
  <main class="swc-content-left">${content}</main>
  <aside class="swc-content-rightmenu">
    <div class="menucontentarea">
      <div class="rightmenuheader"><div class="header"><span>Control</span></div></div>
      <div class="rightmenuheader"><div class="header">Manage private data</div></div>
    </div>
    <div id="inventorypersonal"><div class="invSelected">Personal</div>
      <div class="inventory-item"><div class="inventory-data-area">
        <div><a href="${origin}${vehicles}">Vehicles</a></div>
        <div><a href="${origin}${vehicles}">Private count</a></div>
      </div></div>
    </div>
  </aside>
</div>`

function route(path: string) {
  vi.stubGlobal('location', new URL(path, origin))
}

function owned(name: 'Items' | 'Vehicles') {
  const tab = `<div class="inventory_header"><div class="inventory_middle">
    <span><span class="active"><a>[My Owned ${name}]</a></span></span>
  </div></div>`
  document.body.innerHTML = fixture.replace(
    content,
    `<div class="inventory" data-meridian-items><form id="inventory-form">
      ${tab}<table></table>${tab}
    </form></div>`,
  )
}

beforeEach(() => {
  cli.mockReset()
  stamp.mockReset().mockReturnValue(revision)
  route('/members/position/')
  document.documentElement.dataset.meridianReview = '1'
  document.documentElement.dataset.meridianBuild = revision
  document.body.innerHTML = fixture
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.meridianReview
  delete document.documentElement.dataset.meridianBuild
  document.body.replaceChildren()
})

describe('one-screen survey', () => {
  it('measures separate regions and reports only fixed structural fields without edits', () => {
    const main = document.querySelector('main')
    Object.defineProperties(main, { clientWidth: { value: 825 }, scrollWidth: { value: 831 } })
    Object.defineProperty(document.querySelector('aside'), 'clientWidth', { value: 100000 })
    const before = document.body.innerHTML
    const result = surveyScreen('position', revision)
    expect(result).toEqual({
      personalInventory: true,
      menuContent: true,
      topMenu: true,
      masthead: true,
      alerts: true,
      table: false,
      form: true,
      list: true,
      grid: false,
      meridianShell: false,
      meridianItems: false,
      Control: true,
      Manage: false,
      Information: false,
      Inventory: false,
      Actions: false,
      viewport: { width: 0, overflow: false },
      shell: { width: 0, overflow: false },
      header: { width: 0, overflow: false },
      main: { width: 825, overflow: true },
      rightRail: { width: 16384, overflow: false },
    })
    expect(document.body.innerHTML).toBe(before)
  })

  it.each([
    ['equipment', '/members/position/?action=Equipment'],
    ['party', '/members/position/?action=PARTY'],
    ['travel', '/members/position/?action=travel'],
    ['character', '/members/character/'],
  ] as const)('accepts a matching %s screen', (screen, path) => {
    route(path)
    expect(surveyScreen(screen, revision)).not.toBeNull()
  })

  it.each([
    ['position', 'https://www.swcombine.com.example.org/members/position/'],
    ['position', 'https://example@www.swcombine.com/members/position/'],
    ['position', 'http://www.swcombine.com/members/position/'],
    ['position', '/members/login/'],
    ['position', '/members/position/#other'],
    ['position', '/members/position/?action=Travel'],
    ['character', '/members/character/?profile=private'],
    ['equipment', '/members/position/?action=Party'],
    ['party', '/members/position/?action=Party&action=Party'],
    ['travel', '/members/position/?action=Travel&other=1'],
    ['travel', '/members/position/?action=Traveling'],
  ] as const)('stops for %s on %s', (screen, path) => {
    route(path)
    expect(surveyScreen(screen, revision)).toBeNull()
  })

  it.each([
    '<input type="password">',
    '<form action="/login"></form>',
    '<iframe></iframe>',
    '<dialog open></dialog>',
    '<div role="dialog"></div>',
    '<div aria-modal="true"></div>',
    '<div class="swc-grid swc-content"></div>',
    '<div class="swc-content-left"></div>',
    '<div class="swc-content-rightmenu"></div>',
    '<div class="swc_header header_spacer_minwidth"></div>',
  ])('refuses unsafe or ambiguous markup %s', (markup) => {
    document.body.insertAdjacentHTML('beforeend', markup)
    expect(surveyScreen('position', revision)).toBeNull()
  })

  it('requires the current review loader and the full shell', () => {
    expect(surveyScreen('position', revision + 'old')).toBeNull()
    delete document.documentElement.dataset.meridianReview
    expect(surveyScreen('position', revision)).toBeNull()
    document.documentElement.dataset.meridianReview = '1'
    document.querySelector('aside')?.remove()
    expect(surveyScreen('position', revision)).toBeNull()
  })

  it('requires both active personal Items tabs and excludes unrelated queries', () => {
    route(inventory)
    owned('Items')
    expect(surveyScreen('items', revision)).toMatchObject({ meridianItems: true, table: true })
    route(inventory + '?entityType=17')
    expect(surveyScreen('items', revision)).not.toBeNull()
    route(inventory + '?entityType=17&action=edit')
    expect(surveyScreen('items', revision)).toBeNull()
    route(inventory)
    document.body.innerHTML = document.body.innerHTML.replace(
      'My Owned Items',
      'My Owned Items private',
    )
    expect(surveyScreen('items', revision)).toBeNull()
    document.querySelector('.inventory_header')?.remove()
    expect(surveyScreen('items', revision)).toBeNull()
  })

  it('matches Vehicles only by its numeric personal destination and its two active tabs', () => {
    owned('Vehicles')
    route(vehicles)
    expect(surveyScreen('vehicles', revision)).not.toBeNull()
    expect(surveyScreen('items', revision)).toBeNull()
    for (const suffix of ['', '?entityType=24', '?entityType=Vehicles', '?entityType=42&other=1']) {
      route(inventory + suffix)
      expect(surveyScreen('vehicles', revision)).toBeNull()
    }
    route(vehicles)
    document.querySelector('.invSelected')?.remove()
    expect(surveyScreen('vehicles', revision)).toBeNull()
    owned('Vehicles')
    document.querySelector('.inventory-data-area a')?.remove()
    expect(surveyScreen('vehicles', revision)).toBeNull()
    owned('Items')
    expect(surveyScreen('vehicles', revision)).toBeNull()
  })
})

describe('CLI boundary', () => {
  it('rejects arbitrary text and any unexpected field, type or measurement', () => {
    const result = surveyScreen('position', revision)
    expect(parseSurvey(JSON.stringify(result))).toEqual(result)
    expect(parseSurvey('private')).toBeNull()
    for (const value of [
      null,
      [],
      {},
      { ...result, private: true },
      { ...result, table: 'private' },
      { ...result, grid: undefined },
      { ...result, header: { width: 1, overflow: true, other: 2 } },
      { ...result, main: { width: 0, overflow: 'private' } },
    ])
      expect(parseSurvey(JSON.stringify(value))).toBeNull()
    for (const width of [-1, 0.1, 16385, 'private']) {
      expect(
        parseSurvey(JSON.stringify({ ...result, shell: { width, overflow: false } })),
      ).toBeNull()
    }
  })

  it('sends one self-contained read to swc and prints only validated JSON', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    cli.mockImplementation((_node, args) => {
      expect(args.slice(1, 4)).toEqual(['-s=swc', '--raw', 'eval'])
      const result: unknown = runInNewContext(`(${args[4]})()`, { window, document, location })
      return { status: 0, stdout: JSON.stringify(result) }
    })
    expect(runSurvey(['position'])).toBe(0)
    expect(cli).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledWith(JSON.stringify(surveyScreen('position', revision), null, 2))
  })

  it('does not contact the bridge for an implicit screen, extra arguments or invalid build', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const args of [[], ['private'], ['position', '--other']]) expect(runSurvey(args)).toBe(2)
    stamp.mockReturnValue('private')
    expect(runSurvey(['items'])).toBe(1)
    expect(cli).not.toHaveBeenCalled()
    expect(JSON.stringify(error.mock.calls)).not.toContain('private')
  })

  it('discards CLI failures, unexpected output and a result invalidated by a rebuild', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const status of [0, 1]) {
      cli.mockReturnValue({ status, stdout: 'private' })
      expect(runSurvey(['position'])).toBe(1)
    }
    cli.mockReturnValue({ status: 0, stdout: JSON.stringify(surveyScreen('position', revision)) })
    stamp.mockReturnValueOnce(revision).mockReturnValueOnce('other')
    expect(runSurvey(['position'])).toBe(1)
    expect(log).not.toHaveBeenCalled()
    expect(JSON.stringify(error.mock.calls)).not.toContain('private')
  })
})
