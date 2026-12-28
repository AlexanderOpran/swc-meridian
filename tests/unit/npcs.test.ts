import { describe, expect, it } from 'vitest'
import { bindNpcs } from '../../src/adapters/npcs'
import { free, locked, worn, type NpcsModel } from '../../src/features/npcs/model'

const bar = (text: string) =>
  `<coloured-status-bar3 value="0.02" value-max="0.07"><div title="${text}">${text}</div></coloured-status-bar3>`

interface Hand {
  id: string
  name: string
  words?: string
  portrait?: string
  body?: string
}

const human = '<a href="/rules/?Races">Human</a> Rifleman'
const gear = `
  <div class="item_slot_container"><img class="slot item_slot" title="Chest - Plate Vest"></div>
  <div class="item_slot_container"><img class="slot item_slot" title="Primary - Dock Carbine"></div>
  <img class="slot empty_slot"><img class="slot slot_frame">
  <div id="open_slot_2" class="drop_slot slot item_slot" title="Back - Empty"></div>
  <img class="item_lock item_slot" title="Main weapon is not dual wielded">
  <img class="slot empty_slot"><img class="slot slot_frame">
  <div id="open_slot_1024" class="slot item_slot" title="Primary Dual - Locked"></div>`

const card = ({ id, name, words = human, portrait = 'npc_m2.jpg', body = gear }: Hand) =>
  `<div data-uid="10:${id}" class="partyable_box item_box type_10"><table><tbody><tr>
    <td><a href="/members/position/?viewpoint=10:${id}"><img src="/npcs/${portrait}" title="${name}"></a></td>
    <td><p><b><a href="/members/position/?viewpoint=10:${id}">${name}</a></b><br>${words}<br><br>
      <a href="/members/position/?action=Equipment&viewpoint=10:${id}">Manage NPC Items</a><br>
      <a href="/members/character/?npcID=${id}">View skills</a><br>
      <a href="/members/inventory2/jump.php?entity[]=10:${id}">View in inventory</a></p></td></tr></tbody></table>
    <div class="npc_fitout_container"><div class="fitout_container">${body}</div>
      <table class="fitout_info_container"><tbody>
        <tr><th>Weight:</th><td>${bar('22.8 kg / 70 kg')}</td></tr>
        <tr><th>Volume:</th><td>${bar('660 L / 7.5 m³')}</td></tr>
        <tr><th>Armour:</th><td>12</td></tr></tbody></table></div></div>`

const crew = [
  card({ id: '1', name: 'Rusk Adair' }),
  card({ id: '2', name: 'Nessa Brandt', portrait: 'npc_f1.jpg' }),
].join('')

function page(boxes = crew, change: (html: string) => string = (html) => html) {
  document.body.innerHTML = change(`<div id="column"><div id="flashmsgArea"></div>
    <div class="tablecell horizontal-menu"><a href="/members/npc/">NPC Equipment</a>
      <a href="/members/npc/training.php">NPC Training</a></div>
    <div class="tablecell"><div id="mainView"><h2 class="fancy">NPCs In Your Party</h2>
      <div class="centered_item_boxes">${boxes}</div></div></div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

const read = (column: HTMLElement) => (bindNpcs(column)?.read() ?? null) as NpcsModel | null

function group(column = page()) {
  const [first] = read(column)?.groups ?? []
  if (!first) throw new Error('No group')
  return first
}

describe('NPC Control', () => {
  it('reads who follows the player and what each one wears', () => {
    const model = read(page())
    expect(model?.title).toBe('NPC Control')
    expect(model?.nav?.map(({ label }) => label)).toEqual(['NPC Equipment', 'NPC Training'])
    const { name, npcs } = group()
    expect(name).toBe('NPCs In Your Party')
    expect(npcs).toMatchObject([
      {
        name: 'Rusk Adair',
        kind: 'Human Rifleman',
        figure: 'man',
        weight: { now: 22.8, max: 70 },
        facts: [{ label: 'Armour', value: '12' }],
      },
      { name: 'Nessa Brandt', figure: 'woman' },
    ])
  })

  it('tells worn, free and locked places apart, with the codes of Equipment', () => {
    const [guard] = group().npcs
    if (!guard) throw new Error('Nobody')
    expect(worn(guard)).toMatchObject([
      { code: 4, name: 'Chest', type: 'Plate Vest' },
      { code: 16, name: 'Primary', type: 'Dock Carbine' },
    ])
    expect(free(guard)).toMatchObject([{ code: 2, name: 'Back', locked: '' }])
    expect(locked(guard)).toMatchObject([
      { code: 1024, name: 'Primary Dual', locked: 'Main weapon is not dual wielded' },
    ])
  })

  it('keeps the links of the page and leaves out the one to the race', () => {
    const [guard] = group().npcs
    expect(guard?.manage).toMatchObject({ label: 'Manage NPC Items' })
    expect(guard?.manage?.href).toContain('action=Equipment&viewpoint=10:1')
    expect(guard?.links.map(({ label }) => label)).toEqual(['View skills', 'View in inventory'])
  })

  it('shows the words of the page when nobody follows', () => {
    expect(group(page('There are no NPCs in your party.'))).toMatchObject({
      npcs: [],
      words: ['There are no NPCs in your party.'],
    })
  })

  it.each([
    ['an NPC without a name', crew.replace(/<b>.*?<\/b>/u, '').replace('title="Rusk Adair"', '')],
    ['a place that it can not read', crew.replace('title="Chest - Plate Vest"', 'title="Chest"')],
    ['an NPC without places', card({ id: '1', name: 'Rusk Adair', body: '' })],
    ['a control in an empty group', 'Nobody. <button>Hire</button>'],
  ])('leaves the page alone with %s', (_, boxes) => {
    expect(read(page(boxes))).toBeNull()
  })

  it('leaves other pages alone', () => {
    const other = page(crew, (html) => html.replace('NPCs In Your Party', 'Vendors'))
    expect(bindNpcs(other)).toBeNull()
    const loose = page(crew, (html) => html.replace('</h2>', '</h2>Loose words'))
    expect(read(loose)).toBeNull()
  })
})
