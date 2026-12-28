import { afterEach, describe, expect, it } from 'vitest'
import { detectItems, readFilter, readItemTable } from '../../src/adapters/items'

const tab = `<div class="inventory_header"><div class="inventory_middle">
  <span><span class="active"><a>‹ My&nbsp; owned ITEMS (2) ›</a></span></span>
</div></div>`

function item(key: string, name: string, parity: 'odd' | 'even') {
  return `<tbody><tr class="inventory_entity_row ${parity}"
    data-id="${key}" data-name="Unrendered name" data-typename="Field kit">
    <td><input class="id-selector" type="checkbox" value="${key}"></td>
    <td class="inventory_image"><a><img class="blockImage" alt=""></a></td>
    <td>ID# <a href="/members/inventory2/jump.php?entity[]=12:${key}">${key}</a><br>
      <strong><span><span class="textInlineEdit"> ${name} </span></span></strong><br>
      Info: <span class="textInlineEdit"> ... </span><br>
      Quartermaster: <span class="textInlineEdit"> None </span><br>
      Carrier: <span class="textInlineEdit"> None </span>
    </td>
    <td class="inventory_location" title="Extra details">Stored in: Light Freighter
      <em>Upper   Reach</em> (<a href="/members/inventory2/jump.php?entity[]=2:881">#881</a>)<br>
      Room: Bay <b>Three</b><br>Sector: <a href="/rules/?Galaxy_Map&sectorID=1" target="_blank">Low Meridian</a><br>
      System: <a href="/rules/?Galaxy_Map&systemID=2" target="_blank">Farwater</a> (-31, 64)
      <span style="display:none">Tooltip</span>
    </td>
    <td>Slot: Belt<br><br> In <em>storage</em>
      <span role="tooltip">Tooltip</span><span aria-hidden="true">Decoration</span>
    </td>
    <td class="inventoryStatusIcons"></td>
    <td></td>
  </tr></tbody>`
}

function inventory(entities: string) {
  return `<div class="inventory"><form id="inventory-form">
    ${tab}<div class="inventory_select"></div>
    <table class="inventory_list_table">
      <tbody><tr class="header">
        <td>Select</td><td>Type</td><td>Assign To</td><td>Location</td>
        <td>Status</td><td></td><td>Options</td>
      </tr></tbody>
      ${entities}
    </table>
    <div class="inventory_select"></div>
    <div class="inventory_action_pane"></div>${tab}
  </form></div>`
}

const sample = inventory(item('11', 'Rivet', 'odd') + item('22', 'Dovetail', 'even'))

afterEach(() => {
  document.body.replaceChildren()
})

describe('owned Items adapter', () => {
  it('binds original controls and returns only rendered labels and lines without changing the page', () => {
    document.body.innerHTML = sample
    const observer = new MutationObserver(() => {})
    observer.observe(document.body, {
      childList: true,
      attributes: true,
      characterData: true,
      subtree: true,
    })
    const binding = detectItems(document)
    const first = binding?.rows[0]
    if (!first) throw new Error('Expected the first fictional item')
    expect(binding?.root).toBe(document.querySelector('div.inventory'))
    expect(binding?.header).toBe(document.querySelector('tr.header'))
    expect(binding?.rows).toHaveLength(2)
    const { row, check, art, key, ...display } = first
    expect(typeof key).toBe('number')
    expect(row).toBe(document.querySelector('tr.odd'))
    expect(check).toBe(row.querySelector('input.id-selector'))
    expect(art).toBe(row.querySelector('img'))
    expect(display).toMatchObject({
      name: 'Rivet',
      type: 'Field kit',
      notes: [],
      status: [
        { text: 'Slot: Belt', warning: false },
        { text: 'In storage', warning: false },
      ],
    })
    // The game starts with the sector. The page of the ship and the nearest world come first here.
    expect(
      display.location.map(({ role, label, name, note }) => [role, label, name, note]),
    ).toEqual([
      ['craft', 'Stored in', 'Upper Reach', 'Light Freighter'],
      ['room', 'Room', 'Bay Three', ''],
      ['world', 'System', 'Farwater', '-31, 64'],
      ['world', 'Sector', 'Low Meridian', ''],
    ])
    expect(display.location[0]?.href).toContain('jump.php?entity[]=2:881')
    expect(display.location.map(({ fresh }) => fresh)).toEqual([false, false, true, true])
    expect(observer.takeRecords()).toEqual([])
    observer.disconnect()
  })

  it('reads what is written on an item, and nothing where the game says none', () => {
    document.body.innerHTML = sample
      .replace(
        'Info: <span class="textInlineEdit"> ... ',
        'Info: <span class="textInlineEdit"> Survey team ',
      )
      .replace(
        'Quartermaster: <span class="textInlineEdit"> None ',
        'Quartermaster: <span class="textInlineEdit"> Mira Fen ',
      )
    const binding = detectItems(document)
    expect(binding?.rows[0]?.notes).toEqual([
      { label: 'Info', value: 'Survey team' },
      { label: 'Quartermaster', value: 'Mira Fen' },
    ])
    expect(binding?.rows[1]?.notes).toEqual([])
  })

  it('names the person who carries an item before the ship they are in', () => {
    document.body.innerHTML = sample.replace(
      'Stored in: Light',
      'Carried by: <em>Mira Fen</em><br>Passenger in: Light',
    )
    const [first] = detectItems(document)?.rows ?? []
    expect(first?.location.slice(0, 2).map(({ role, name }) => [role, name])).toEqual([
      ['carrier', 'Mira Fen'],
      ['craft', 'Upper Reach'],
    ])
  })

  it('names an applied filter by the option the player chose', () => {
    const filter = (fields: string) => {
      document.body.innerHTML = sample.replace(
        '<div class="inventory">',
        `<div class="inventory"><form id="filter-form">${fields}</form>`,
      )
      const root = document.querySelector<HTMLElement>('.inventory')
      return root && readFilter(root)
    }
    const place = '<select><option>Any place</option><option selected>Farwater</option></select>'
    expect(filter('<select><option>Any place</option><option>Farwater</option></select>')).toBe('')
    expect(filter(place)).toBe('Farwater')
    expect(filter(place + '<input type="text" value="relay">')).toBe('Filter on')
    document.body.innerHTML = sample
    const root = document.querySelector<HTMLElement>('.inventory')
    expect(root && readFilter(root)).toBe('')
  })

  it('accepts a verified empty inventory and an item without artwork or status text', () => {
    document.body.innerHTML = inventory('')
    expect(detectItems(document)?.rows).toEqual([])
    document.body.innerHTML = sample
      .replace('<img class="blockImage" alt="">', '')
      .replace(/<td>Slot[\s\S]*?<\/td>/u, '<td></td>')
      .replace('<div class="inventory_select"></div>', '')
    expect(detectItems(document)?.rows[0]).toMatchObject({ art: null, status: [] })
  })

  it('keeps only the form’s own checkboxes when a filter conceals a group', () => {
    document.body.innerHTML = '<form id="other"></form>' + sample
    const row = document.querySelector<HTMLTableRowElement>('tr.odd')
    if (!row?.parentElement) throw new Error('Missing fixture group')
    row.parentElement.style.visibility = 'collapse'
    row.cells[0]?.insertAdjacentHTML(
      'beforeend',
      '<input class="id-selector" type="checkbox" form="other" checked>',
    )
    const binding = detectItems(document)
    expect(binding?.rows.map((entry) => entry.name)).toEqual(['Dovetail'])
    expect(binding?.concealed).toEqual([row.querySelector('input:not([form])')])
  })

  it('refreshes changed rows and checks native identity even when a row is cached', () => {
    document.body.innerHTML = sample
    const binding = detectItems(document)
    const first = binding?.rows[0]
    const second = binding?.rows[1]
    if (!binding || !first || !second) throw new Error('Expected two fictional items')
    const cache = new Map([[second.row, second]])
    first.row.cells[4]?.replaceChildren('Packed')
    second.row.cells[1]?.insertAdjacentHTML(
      'beforeend',
      '<button data-meridian-owned>Inspect</button>',
    )
    const refreshed = readItemTable(binding.table, cache)?.rows
    expect(refreshed?.[0]?.status).toEqual([{ text: 'Packed', warning: false }])
    expect(refreshed?.[1]).toBe(second)
    second.check.value = 'changed'
    expect(readItemTable(binding.table, cache)).toBeNull()
    second.check.value = '22'
    binding.header.insertCell()
    expect(readItemTable(binding.table, cache)).toBeNull()
  })

  it('keeps focus identity through renaming but retires it when a row is reused', () => {
    document.body.innerHTML = sample
    const binding = detectItems(document)
    const first = binding?.rows[0]
    if (!binding || !first) throw new Error('Expected the first fictional item')
    first.row.querySelector('strong .textInlineEdit')?.replaceChildren('A different name')
    expect(readItemTable(binding.table)?.rows[0]).toMatchObject({
      key: first.key,
      name: 'A different name',
    })
    first.check.value = '33'
    first.row.dataset.id = '33'
    const refreshed = readItemTable(binding.table, new Map([[first.row, first]]))?.rows
    expect(refreshed).toHaveLength(2)
    expect(refreshed?.[0]?.key).not.toBe(first.key)
  })

  it.each([
    ['ambiguous inventory', sample + sample],
    ['other ownership', sample.replace('My&nbsp; owned', 'Other')],
    ['negated ownership', sample.replace('My&nbsp;', 'Not my ')],
    ['mixed ownership', sample.replace('ITEMS (2)', 'ITEMS and faction assets')],
    [
      'checkbox for an unrelated form',
      '<form id="other"></form>' + sample.replace('value="11"', 'value="11" form="other"'),
    ],
    ['one active header', sample.replace(tab, '')],
    ['missing selection tool', sample.replaceAll('inventory_select', 'unknown')],
    ['missing action pane', sample.replace('inventory_action_pane', 'unknown')],
    [
      'extra listing',
      sample.replace('</table>', '</table><table class="inventory_list_table"></table>'),
    ],
    ['wrong header order', sample.replace('<td>Assign To</td>', '<td>Location</td>')],
    ['extra footer', sample.replace('</table>', '<tfoot></tfoot></table>')],
    ['extra body row', sample.replace('</tr></tbody>\n    ', '</tr><tr></tr></tbody>')],
    ['duplicate identity', sample.replaceAll('"22"', '"11"')],
    ['mismatched checkbox', sample.replace('value="11"', 'value="88"')],
    ['extra checkbox', sample.replace('value="11">', 'value="11"><input type="checkbox">')],
    ['merged cell', sample.replace('<td>Slot', '<td rowspan="2">Slot')],
    ['missing label', sample.replace('Rivet', '')],
    ['missing type', sample.replace('data-typename="Field kit"', '')],
    ['ambiguous image', sample.replace('alt="">', 'alt=""><img class="blockImage" alt="">')],
    ['unrecognized location', sample.replace('inventory_location', 'unknown')],
  ])('does not enhance a page with %s', (_reason, markup) => {
    document.body.innerHTML = markup
    expect(detectItems(document)).toBeNull()
  })
})
