import { describe, expect, it, vi } from 'vitest'
import { bindProduction } from '../../src/adapters/production'
import {
  covered,
  drawdown,
  glassPath,
  shown,
  type ProductionModel,
} from '../../src/features/production/model'
import { useSave } from '../../src/features/production/save'
import { listed } from '../../src/features/screens/words'

const need = (name: string, amount: string) =>
  `<li class="prod-need"><span class="prod-need-name">${name}</span>
    <span class="prod-need-amount">${amount}</span></li>`

const store = (name: string, held: string) =>
  `<tr class="prod-store"><th class="prod-store-name">${name}</th>
    <td class="prod-store-held">${held}</td></tr>`

const field = (name: string, control: string) =>
  `<label class="prod-field"><span class="prod-field-name">${name}</span>${control}</label>`

function page(change: (html: string) => string = (html) => html) {
  document.body.innerHTML = change(`<div id="column"><div class="production-page">
    <span class="prod-location">Aster Vale, Ember Quay, Lantern Works</span>
    <p class="prod-answer warning">Field pack can't start.</p>
    <section class="prod-line running"><h2 class="prod-status">In production</h2>
      <button class="prod-turn" type="button">Pause production</button>
      <section class="prod-abort">
        <button class="prod-abort-press" type="button">Abort production</button></section></section>
    <span class="prod-count">3 of 20 projects</span><span class="prod-crew">26 workers free</span>
    <ol class="prod-queue">
      <li class="prod-project" data-id="lantern"><b class="prod-name">Storm lantern</b>
        <span class="prod-quantity">24 units</span><span class="prod-workers">14 workers</span>
        <span class="prod-share">64%</span><span class="prod-due">Year 28 Day 33, 10:06</span>
        <span class="prod-remaining">in 21 h</span></li>
      <li class="prod-project" data-id="lamp"><b class="prod-name">Harbor lamp</b>
        <span class="prod-quantity">48 units</span><span class="prod-takes">1 day 19 h</span>
        <ul>${need('Copper', '96 kg')}${need('Ferrite', '1,000 kg')}</ul>
        <button class="prod-earlier" type="button" disabled>Move up</button>
        <button class="prod-later" type="button">Move down</button>
        <button class="prod-delete" type="button">Delete</button></li>
      <li class="prod-project" data-id="pack"><b class="prod-name">Field pack</b>
        <span class="prod-quantity">12 units</span><ul>${need('Ferrite', '360 kg')}</ul></li>
    </ol>
    <table>${store('Copper', '380 kg')}${store('Ferrite', '1,240 kg')}</table>
    <form class="prod-add">
      ${field('Datacard', '<select><option value="">Choose</option><option value="1">Pier light</option></select>')}
      ${field('Quantity', '<input type="number" min="1" max="48" value="1">')}
      <button class="prod-save" type="submit">Add to queue</button></form>
    <a class="prod-link" href="/index.php?p=materials">Raw Materials</a>
    </div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

function read(column: HTMLElement): ProductionModel {
  const model = bindProduction(column)?.read()
  if (!model) throw new Error('No model')
  return model as ProductionModel
}

describe('production page', () => {
  it('reads the project in work, the queue in its own order and the materials', () => {
    const model = read(page())
    expect(model).toMatchObject({
      flow: 'running',
      status: 'In production',
      place: ['Aster Vale', 'Ember Quay', 'Lantern Works'],
      notice: { text: "Field pack can't start.", warning: true },
      front: { name: 'Storm lantern', share: 64, remaining: 'in 21 h', needs: [] },
      stores: [
        { name: 'Copper', held: 380, unit: 'kg' },
        { name: 'Ferrite', held: 1240, unit: 'kg' },
      ],
    })
    expect(model.queue.map(({ name }) => name)).toEqual(['Harbor lamp', 'Field pack'])
    expect(model.queue[0]?.needs).toContainEqual({
      name: 'Ferrite',
      amount: 1000,
      unit: 'kg',
    })
  })

  it('says nothing about amounts in two different units', () => {
    const column = page()
    for (const need of column.querySelectorAll('.prod-queue li *'))
      if (!need.childElementCount && need.textContent === '1,000 kg') need.textContent = '1 t'
    expect(bindProduction(column)?.read()).toBeNull()
  })

  it('presses the original control once and respects a control that the game closed', () => {
    const column = page()
    const model = read(column)
    const pressed = vi.fn()
    column.querySelector('form')?.addEventListener('submit', (event) => {
      event.preventDefault()
    })
    for (const control of column.querySelectorAll('button'))
      control.addEventListener('click', () => {
        pressed(control.className)
      })
    model.turn?.press()
    model.abort?.control.press()
    model.queue[0]?.earlier?.press()
    model.queue[0]?.later?.press()
    model.add?.save.press()
    expect(pressed.mock.calls).toEqual([
      ['prod-turn'],
      ['prod-abort-press'],
      ['prod-later'],
      ['prod-save'],
    ])
  })

  it('writes a value where the player would and names the limit of the field', () => {
    const column = page()
    const quantity = read(column).add?.fields[1]
    const input = column.querySelector('input')
    const typed = vi.fn()
    input?.addEventListener('input', typed)
    expect(quantity).toMatchObject({ label: 'Quantity', least: 1, most: 48, problem: '' })
    quantity?.write('90')
    expect(input?.value).toBe('90')
    expect(typed).toHaveBeenCalledOnce()
    expect(quantity?.problem).toBe('Quantity can be 1 to 48')
    quantity?.write('12')
    expect(quantity?.problem).toBe('')
  })

  it('leaves an unfamiliar page alone', () => {
    expect(bindProduction(page((html) => html.replace('production-page', 'other')))).toBeNull()
    for (const [from, to] of [
      ['prod-line running', 'prod-line drifting'],
      ['1,000 kg', 'plenty'],
      ['1,240 kg', 'enough'],
      ['prod-line running', 'prod-line idle'],
      ['>Harbor lamp<', '><'],
      ['<button class="prod-save"', '<input name="reason"><button class="prod-save"'],
      ['Abort production</button>', 'Abort</button><div class="prod-confirm">Sure?</div>'],
    ] as const)
      expect(bindProduction(page((html) => html.replace(from, to)))?.read(), to).toBeNull()
  })

  it('shows a material that the page asks for and does not list', () => {
    const { stores } = read(page((html) => html.replace(store('Copper', '380 kg'), '')))
    expect(stores).toContainEqual({ name: 'Copper', held: null, unit: '' })
  })
})

describe('the key that saves a project', () => {
  it('waits for the fields that are still empty and names them', () => {
    const column = page()
    const { add } = read(column)
    if (!add) throw new Error('No form')
    const { ready, blank, settle } = useSave(
      () => add,
      () => null,
    )
    expect(ready.value).toBe(false)
    expect(blank.value).toEqual(['Datacard'])
    add.fields[0]?.write('1')
    settle()
    expect(ready.value).toBe(true)
    // The game decides whether a number is valid, but an empty field is not a number.
    add.fields[1]?.write('90')
    settle()
    expect(ready.value).toBe(true)
    add.fields[1]?.write('')
    settle()
    expect(ready.value).toBe(false)
    expect(blank.value).toEqual(['Quantity'])
  })
})

describe('materials along the line', () => {
  const stores = [
    { name: 'Copper', held: 380, unit: 'kg' },
    { name: 'Ferrite', held: 1240, unit: 'kg' },
  ]
  const line = [
    { needs: [{ name: 'Ferrite', amount: 1000 }] },
    { needs: [{ name: 'Ferrite', amount: 360 }] },
    { needs: [{ name: 'Copper', amount: 80 }] },
  ]

  it('takes them out in the order of the queue and finds the project that lacks some', () => {
    const draws = drawdown(stores, line)
    expect(draws[0]?.[1]).toEqual({
      before: 1240,
      need: 1000,
      after: 240,
      short: 0,
      unknown: false,
    })
    expect(draws[1]?.[1]).toMatchObject({ before: 240, need: 360, after: 0, short: 120 })
    expect(draws[2]?.[0]).toMatchObject({ before: 380, need: 80, after: 300, short: 0 })
    expect(covered(draws)).toBe(1)
    expect(covered(draws.slice(0, 1))).toBe(1)
  })

  it('claims no shortage of something that the page does not list', () => {
    const unlisted = [...stores, { name: 'Lead', held: null, unit: '' }]
    const asked = [
      { needs: [{ name: 'Copper', amount: 80 }] },
      { needs: [{ name: 'Lead', amount: 9 }] },
      { needs: [{ name: 'Copper', amount: 80 }] },
    ]
    const draws = drawdown(unlisted, asked)
    expect(draws.map((row) => row[2]?.unknown)).toEqual([false, true, false])
    expect(draws[1]?.[2]?.short).toBe(0)
    // The second project needs an unlisted material, so only the first one is certainly covered.
    expect(covered(draws)).toBe(1)
  })

  it('keeps the order of the page, whatever is missing', () => {
    expect(shown(stores).map(({ name }) => name)).toEqual(['Copper', 'Ferrite'])
    expect(shown(stores.toReversed()).map(({ name }) => name)).toEqual(['Ferrite', 'Copper'])
  })

  it('gives a material its color by its name, wherever the page lists it', () => {
    const tones = (list: typeof stores) =>
      Object.fromEntries(shown(list).map(({ name, tone }) => [name, tone]))
    const more = ['Resin', 'Silica', 'Lead', 'Coil'].map((name) => ({ name, held: 9, unit: 'kg' }))
    const all = tones([...stores, ...more])
    expect(new Set(Object.values(all)).size).toBe(6)
    expect(tones([...more, ...stores].toReversed())).toEqual(all)
  })

  it('draws a glass that narrows with each project and closes at the bottom', () => {
    expect(glassPath([1, 1])).toBe('M0 0H100V2.6C100 5.4 100 4.6 100 7.4V10H0Z')
    expect(glassPath([1, 0.5, 0])).toMatch(/V12\.6C50 15\.4 0 14\.6 0 17\.4V20H0Z$/u)
  })

  it('joins names in plain words', () => {
    expect(listed([])).toBe('')
    expect(listed(['Ferrite 8', 'Resin 1', 'Copper 3'])).toBe('Ferrite 8, Resin 1 and Copper 3')
  })
})
