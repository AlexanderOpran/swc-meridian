import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindWeapons } from '../../src/adapters/weapons'
import {
  called,
  damageOf,
  isFriend,
  kinds,
  matching,
  rangeLine,
  readiness,
  readouts,
  restOf,
  sorted,
  stateOf,
  together,
  weaponsOf,
  type OverviewModel,
  type Target,
  type TargetingModel,
} from '../../src/features/weapons/model'

type Change = (html: string) => string
type Bar = [prefix: string, now: number, max: number]
interface Group {
  id: string
  name: string
  owner?: string
  place?: string
  mark?: string
  friendly?: boolean
  squad: [type: string, name: string, ...bars: Bar[]][]
}

const bar = ([prefix, now, max]: Bar) =>
  `<coloured-status-bar3 value="${now}" value-max="${max}" tooltip-prefix="${prefix}">
    <div class="csb3-text-overlay" title="${prefix}: ${now} / ${max}">${now} / ${max}</div>
  </coloured-status-bar3>`
const wrap = (bars: Bar[]) =>
  `<div class="hsi_wrap"><hsi-bars3>${bars.map(bar).join('')}</hsi-bars3></div>`

const row = ({ id, name, owner = 'Hostile NPC', place, mark = 'Red', friendly, squad }: Group) =>
  `<tr class="searchable_row" data-searchtext="${owner} 7041099 ${name}"
    data-friendly="${friendly ? 1 : 0}">
    <td><input type="checkbox" class="target-group-checkbox" form="group-attack-form"
      name="targets[]" value="${id}" data-slots="${squad.length * 2}"></td>
    <td><img alt="" title="${mark}"></td>
    <td><strong>${name}</strong><br>${owner}<br>${place ?? 'At 1, 13 range 3'}<br>
      <form class="single-attack-form"><input type="hidden" name="targets[]" value="${id}">
        <input type="submit" name="attack" value="Attack"></form></td>
    <td><div class="squadmembers">${squad
      .map(
        ([type, called, ...bars]) => `<div class="squaddie"><a href="/ox.png"
          data-title="${type} &lt;em&gt;${called}&lt;/em&gt;"><img alt=""></a>${wrap(bars)}</div>`,
      )
      .join('')}</div></td></tr>`

const layout = (main: string) => `<div id="column"><div id="flashmsgArea"></div>
  <div class="cockpit_layout"><div id="cockpit_nav_bar"></div>
    <div id="cockpit_info_area"><img alt="" data-equipto="1:402"></div>
    <div class="cockpit_main_data">${main}</div></div></div>`

function show(html: string) {
  document.body.innerHTML = html
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

const friendlies = `<label title="They can be attacked as well."><input type="checkbox"
  id="show-friendlies-toggle"> Show friendlies</label>`

const targeting = (change: Change = (html) => html) =>
  show(
    change(
      layout(`<h2><span>Weapons Targeting</span><span class="subtitle">${friendlies}
        <input class="qs_filter" type="text"></span></h2>
      <form id="group-attack-form"><input type="hidden" name="action" value="Ground Attack">
        <input type="hidden" name="subaction" value="preview"></form>
      <div id="selected-target-section"><h3>Selected Targets</h3>
        <table id="selected-target-table"><tbody></tbody></table>
        <div><span id="group-attack-status"></span>
          <input id="group-attack-submit" type="submit" form="group-attack-form"
            value="Attack Selected">
          <input id="group-attack-clear" type="button" value="Clear"></div></div>
      <table id="target-table"><tbody>
        ${row({
          id: '11:71',
          name: 'Alpha Marsh Ox',
          squad: [
            ['Marsh ox', 'Alpha Marsh Ox', ['HP', 1297, 1320]],
            ['Marsh ox', 'Marsh Ox', ['HP', 200, 1320]],
          ],
        })}
        ${row({
          id: '10:72',
          name: 'Dagan Roe',
          owner: 'Corin Vale',
          place: 'At 4, 11 range 1',
          squad: [['Human', 'Dagan Roe', ['HP', 19, 80]]],
        })}
        ${row({
          id: '10:73',
          name: 'Teo Lindqvist',
          owner: 'Ilen Marsh',
          place: 'At 3, 12 range 1',
          mark: 'Green',
          friendly: true,
          squad: [['Human', 'Teo Lindqvist', ['HP', 72, 72]]],
        })}
      </tbody></table>`),
    ),
  )

const stats = (lines: Record<string, string | number>) =>
  `&lt;ul&gt;${Object.entries(lines)
    .map(([label, value]) => `&lt;li&gt;${label}: ${value}&lt;/li&gt;`)
    .join('')}&lt;/ul&gt;`
const weapon = (type: string, given: string, lines: Record<string, string | number>) =>
  `<div class="weapon-entry"><div class="weapon-entry-images"><a href="/arm.png"
    data-title="${type} &lt;em&gt;${given}&lt;/em&gt;"><img alt=""></a></div>
    <div class="weapon-entry-name"><span data-overlib-caption="Weapon: ${type}"
      data-overlib-text="${stats(lines)}">${type}</span></div></div>`
const mount = (label: string, ...entries: string[]) =>
  `<div class="weapon-category"><div class="weapon-category-label">${label}</div>
    <div class="weapon-category-entries">${entries.join('')}</div></div>`
const fighter = (id: string, delay: string, health: Bar[], mounts: string, acts = '') =>
  `<tr id="weapons-row-${id}"><td><div class="image_overlay"><img alt="">
    ${delay && `<div><span>${delay}</span></div>`}</div></td>
    <td>${wrap(health)}</td><td><div class="weapons-group">${mounts}</div></td>
    <td class="weapons-actions">${acts}</td></tr>`

const carbine = {
  'Damage Type': 'Energy',
  Firepower: 11,
  'Maximum Hits': 5,
  'Minimum Damage': 5,
  'Maximum Damage': 8,
  'Optimum Range': 3,
  'Drop Off': 4.5,
  Tracking: 1,
}
const lance = { ...carbine, Firepower: 30, 'Maximum Damage': 14, 'Optimum Range': 9 }

const overview = (change: Change = (html) => html) =>
  show(
    change(
      layout(`<h2>Squad Weapons Overview</h2><div><table><tbody>
      ${fighter('1_402', 'In Fire Delay', [['HP', 39, 39]], mount('Primary', weapon('Dock carbine', 'Found on Pier Nine', carbine)))}
      ${fighter(
        '10_403',
        '',
        [['HP', 46, 80]],
        mount('Primary', weapon('Survey lance', 'Survey lance', lance)) +
          mount('Secondary', weapon('Hook', 'Hook', { Firepower: 5, Recoil: 'low' })),
        '<a href="/members/inventory/?viewpoint=10:403"><input type="button" value="Manage NPC Items"></a>',
      )}
      ${fighter('10_404', '', [['HP', 80, 80]], '')}
      ${fighter('13_405', '', [['Hull', 0, 120]], mount('Primary', weapon('Dock carbine', '', carbine)))}
    </tbody></table></div>`),
    ),
  )

function read(column: HTMLElement) {
  const model = bindWeapons(column)?.read()
  if (!model) throw new Error('No model')
  return model
}
const aims = (change?: Change) => read(targeting(change)) as TargetingModel
const arms = (change?: Change) => read(overview(change)) as OverviewModel

function named(model: TargetingModel, name: string): Target {
  const target = model.targets.find((other) => other.name === name)
  if (!target) throw new Error('No target called ' + name)
  return target
}
const names = (targets: readonly Target[]) => targets.map(({ name }) => name)

function find<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector)
  if (!element) throw new Error('Nothing matches ' + selector)
  return element
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('reading Weapons Targeting', () => {
  it('reads who can be shot at, how strong each one is and where', () => {
    const model = aims()
    expect(model).toMatchObject({
      title: 'Weapons Targeting',
      page: 'targeting',
      status: '',
      remarks: [],
      friendlies: {
        enabled: true,
        label: 'Show friendlies',
        note: 'They can be attacked as well.',
      },
      attack: { label: 'Attack Selected', enabled: true },
      clear: { label: 'Clear', enabled: true },
    })
    expect(named(model, 'Alpha Marsh Ox')).toMatchObject({
      flag: { stance: 'enemy', label: 'Enemy', note: 'Red' },
      friendly: false,
      spot: { x: 1, y: 13, range: 3 },
      slots: 4,
      lines: ['Hostile NPC'],
      shown: true,
      squad: [
        {
          type: 'Marsh ox',
          name: 'Alpha Marsh Ox',
          gauges: [{ label: 'HP', meter: { value: 1297, max: 1320 } }],
        },
        { name: 'Marsh Ox', gauges: [{ meter: { value: 200, max: 1320 } }] },
      ],
      acts: [{ label: 'Attack', href: '' }],
    })
    expect(names(model.targets.filter(isFriend))).toEqual(['Teo Lindqvist'])
  })

  it('keeps words of another shape instead of guessing', () => {
    const model = aims((html) =>
      html.replace('At 4, 11 range 1', 'Out of sight').replace('title="Red"', 'title="Wanted"'),
    )
    expect(named(model, 'Dagan Roe')).toMatchObject({
      spot: null,
      lines: ['Corin Vale', 'Out of sight'],
    })
    expect(named(model, 'Alpha Marsh Ox').flag).toEqual({
      stance: 'other',
      label: 'Wanted',
      note: 'Wanted',
    })
  })

  it('finds a chosen row in the other table and keeps it in its place', () => {
    const column = targeting()
    const bound = bindWeapons(column)
    const before = bound?.read() as TargetingModel
    const row = find('[value="11:71"]').closest('tr')
    if (row) find('#selected-target-table tbody').append(row)
    find('#group-attack-status').textContent = '1 selected'
    const after = bound?.read() as TargetingModel
    expect(names(after.targets)).toEqual(names(before.targets))
    expect(after.targets.map(({ key }) => key)).toEqual(before.targets.map(({ key }) => key))
    expect(after.status).toBe('1 selected')
  })

  it('tells an empty list in the words of the page', () => {
    const model = aims((html) =>
      html.replace(
        /(<table id="target-table"><tbody>)[\s\S]*?(<\/tbody>)/,
        '$1<tr><td>Nobody is in range.</td></tr>$2',
      ),
    )
    expect(model).toMatchObject({ targets: [], remarks: ['Nobody is in range.'] })
  })

  it.each<[string, Change]>([
    ['no form for the group', (html) => html.replace('id="group-attack-form"', '')],
    ['a bar without a number', (html) => html.replace('value="19"', 'value="some"')],
    ['a row without a name', (html) => html.replace('<strong>Dagan Roe</strong>', '')],
    ['the same target twice', (html) => html.replaceAll('10:72', '10:73')],
    [
      'an unknown choice that goes along with the attack',
      (html) =>
        html.replace(
          '<h3>Selected Targets</h3>',
          '<select form="group-attack-form" name="mode"><option>Stun</option></select>',
        ),
    ],
    [
      'an unknown key among the targets',
      (html) =>
        html.replace(
          '</tbody></table></div></div></div>',
          '<tr><td><button>Flee</button></td></tr>$&',
        ),
    ],
    [
      'an unknown choice in the row of a target',
      (html) => html.replace('name="attack"', 'name="stun" type="checkbox"> <input $&'),
    ],
    ['two layouts', (html) => html.replace(/<\/div>$/, '<div class="cockpit_layout"></div></div>')],
  ])('leaves a page with %s alone', (_, change) => {
    expect(bindWeapons(targeting(change))?.read() ?? null).toBeNull()
  })
})

describe('pressing on Weapons Targeting', () => {
  it('presses each original control once', () => {
    const model = aims()
    const pressed = vi.fn<(id: string) => void>()
    const sent = vi.fn<(targets: unknown) => void>()
    document.addEventListener(
      'submit',
      (event) => {
        event.preventDefault()
        if (event.target instanceof HTMLFormElement)
          sent(new FormData(event.target).getAll('targets[]'))
      },
      { once: true },
    )
    for (const id of ['group-attack-clear', 'show-friendlies-toggle'])
      find('#' + id).addEventListener('click', () => {
        pressed(id)
      })
    named(model, 'Dagan Roe').acts[0]?.control?.press()
    expect(sent.mock.calls).toEqual([[['10:72']]])
    model.clear?.press()
    model.friendlies?.press()
    expect(pressed.mock.calls.flat()).toEqual(['group-attack-clear', 'show-friendlies-toggle'])
  })

  it('asks the original checkbox each time and lets the page hear of a press', () => {
    const { check } = named(aims(), 'Dagan Roe')
    const box = find<HTMLInputElement>('[value="10:72"]')
    const changed = vi.fn<() => void>()
    box.addEventListener('change', changed)
    expect(check.isOn()).toBe(false)
    check.press()
    expect([box.checked, check.isOn()]).toEqual([true, true])
    expect(changed).toHaveBeenCalledOnce()
    box.checked = false
    expect(check.isOn()).toBe(false)
  })

  it('sends every chosen row, also one that the page hides', () => {
    const column = targeting((html) =>
      html.replace('data-friendly="1"', 'data-friendly="1" style="display: none"'),
    )
    const model = read(column) as TargetingModel
    const friend = named(model, 'Teo Lindqvist')
    expect(friend.shown).toBe(false)
    friend.check.press()
    named(model, 'Alpha Marsh Ox').check.press()
    const sent = vi.fn<(targets: unknown) => void>()
    find('#group-attack-form').addEventListener('submit', (event) => {
      event.preventDefault()
      sent(new FormData(event.target as HTMLFormElement).getAll('targets[]'))
    })
    model.attack?.press()
    expect(sent.mock.calls).toEqual([[['11:71', '10:73']]])
  })
})

describe('judging targets', () => {
  it('adds up the health of a group and names its kinds', () => {
    const { squad } = named(aims(), 'Alpha Marsh Ox')
    expect(together(squad)).toMatchObject([
      { label: 'HP', count: 2, meter: { value: 1497, max: 2640, text: '1,497 / 2,640' } },
    ])
    expect(kinds(squad)).toBe('2 Marsh ox')
    expect(kinds(squad.slice(0, 1))).toBe('Marsh ox')
  })

  it('puts the nearest or the weakest first and keeps the order of equals', () => {
    const { targets } = aims()
    expect(names(sorted(targets, 'listed'))).toEqual([
      'Alpha Marsh Ox',
      'Dagan Roe',
      'Teo Lindqvist',
    ])
    expect(names(sorted(targets, 'near'))).toEqual(['Dagan Roe', 'Teo Lindqvist', 'Alpha Marsh Ox'])
    expect(names(sorted(targets, 'weak'))).toEqual(['Dagan Roe', 'Teo Lindqvist', 'Alpha Marsh Ox'])
  })

  it('finds a target by every word that stands on it, but by no id', () => {
    const { targets } = aims()
    expect(names(matching(targets, 'ENEMY vale'))).toEqual(['Dagan Roe'])
    expect(names(matching(targets, 'friend'))).toEqual(['Teo Lindqvist'])
    expect(names(matching(targets, '7041099'))).toEqual([])
    expect(matching(targets, ' ')).toHaveLength(3)
  })

  it('stands everyone on one line from the player, in steps that can be read', () => {
    const line = rangeLine(aims().targets)
    expect(line?.stops.map(({ range, at }) => [range, at])).toEqual([
      [1, 0.25],
      [3, 0.75],
    ])
    expect(line?.ticks.map(({ range }) => range)).toEqual([0, 1, 2, 3, 4])
    const far = rangeLine(aims((html) => html.replace('range 3', 'range 37')).targets)
    expect(far?.ticks.map(({ range }) => range)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40])
    expect(rangeLine([])).toBeNull()
  })
})

describe('reading Weapons Overview', () => {
  it('says who can fire and never takes silence for a weapon', () => {
    const model = arms()
    expect(model).toMatchObject({ title: 'Weapons Overview', page: 'overview' })
    expect(Array.from(called(model.fighters).values())).toEqual(['You', 'NPC 1', 'NPC 2', 'Droid'])
    expect(model.fighters.map(stateOf)).toEqual([
      'In Fire Delay',
      'Ready',
      'No weapon',
      'No health left',
    ])
    expect(model.fighters.map(readiness)).toEqual(['waiting', 'ready', 'unarmed', 'down'])
    const [act, ...others] = model.fighters[1]?.acts ?? []
    expect(act).toMatchObject({ label: 'Manage NPC Items', control: null })
    expect(act?.href).toMatch(/viewpoint=10:403$/)
    expect(others).toEqual([])
  })

  it('reads the figures of a weapon as text', () => {
    const run = vi.fn<() => void>()
    Object.assign(globalThis, { run })
    const model = arms((html) =>
      html.replace('Damage Type: Energy', 'Damage Type: Energy&lt;img src=x onerror=run()&gt;'),
    )
    const [first] = model.fighters.flatMap(weaponsOf)
    expect(first).toMatchObject({ name: 'Dock carbine', given: 'Found on Pier Nine' })
    expect(first && damageOf(first)).toBe('Energy')
    expect(run).not.toHaveBeenCalled()
  })

  it('gives a damage type of “None” its label, because it says nothing alone', () => {
    const typed = (value: string) => damageOf({ facts: [{ label: 'Damage Type', value }] })
    expect(typed('Energy (Light)')).toBe('Energy (Light)')
    expect(typed('None')).toBe('Damage Type: None')
    expect(damageOf({ facts: [] })).toBe('')
  })

  it('puts every weapon on the same scales and invents no figure', () => {
    const all = arms().fighters.flatMap(weaponsOf)
    const measure = readouts(all)
    const [first, second, hook] = all.map((one) =>
      Object.fromEntries(measure(one).map((readout) => [readout.label, readout])),
    )
    expect(first).toMatchObject({
      Firepower: { text: '11', from: 0, to: 11, max: 30 },
      Damage: { text: '5–8', from: 4, to: 8, max: 14 },
      // Both are distances, so they share a scale.
      'Optimum range': { text: '3', to: 3, max: 9 },
      'Drop off': { text: '4.5', to: 4.5, max: 9 },
      Tracking: { text: '1', max: 5 },
    })
    expect(second).toMatchObject({ Firepower: { to: 30, max: 30 } })
    expect(hook).toMatchObject({ Firepower: { text: '5' }, Damage: { text: '', from: 0, to: 0 } })
    expect(all[2] && restOf(all[2])).toEqual([{ label: 'Recoil', value: 'low' }])
  })

  it.each<[string, Change]>([
    ['an unreadable health bar', (html) => html.replace('value="46"', 'value=""')],
    ['a row of another shape', (html) => html.replace('weapons-row-10_403', 'weapons-row-x')],
    ['a weapon without a name', (html) => html.replace('>Survey lance</span>', '></span>')],
    ['an unknown key', (html) => html.replace('</table>', '</table><button>Reload</button>')],
    [
      'an unknown choice beside a fighter',
      (html) => html.replace('class="weapons-actions">', '$&<select><option>Aim</option></select>'),
    ],
  ])('leaves a page with %s alone', (_, change) => {
    expect(bindWeapons(overview(change))?.read() ?? null).toBeNull()
  })
})
