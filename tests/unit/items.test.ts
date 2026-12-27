import { afterEach, describe, expect, it } from 'vitest'
import { detectItems, readItemTable } from '../../src/adapters/items'

const tab = `<div class="inventory_header"><div class="inventory_middle">
  <span><span class="active"><a>‹ My&nbsp; owned ITEMS (2) ›</a></span></span>
</div></div>`

function item(key: string, name: string, parity: 'odd' | 'even') {
  return `<tbody><tr class="inventory_entity_row ${parity}"
    data-id="${key}" data-name="Unrendered name" data-typename="Unrendered type">
    <td><input class="id-selector" type="checkbox" value="${key}"></td>
    <td class="inventory_image"><a><img class="blockImage" alt=""></a></td>
    <td>
      <a>Field <em>kit</em></a>
      <strong><span class="textInlineEdit">${name}</span></strong>
      <span class="textInlineEdit">Edit</span><input value="Draft">
    </td>
    <td class="inventory_location" title="Extra details">
      <a>Upper   deck</a><br><span hidden>Hidden metadata</span>
      <span>Bay <b>Three</b></span><span style="display:none">Tooltip</span>
    </td>
    <td>Ready<br><br> In <em>storage</em>
      <span role="tooltip">Tooltip</span><span aria-hidden="true">Decoration</span>
    </td>
    <td class="inventoryStatusIcons"></td>
    <td><button type="button">Options</button></td>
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
    expect(display).toEqual({
      name: 'Rivet',
      type: 'Field kit',
      location: ['Upper deck', 'Bay Three'],
      status: [
        { text: 'Ready', warning: false },
        { text: 'In storage', warning: false },
      ],
    })
    expect(observer.takeRecords()).toEqual([])
    observer.disconnect()
  })

  it('accepts a verified empty inventory and an item without artwork or status text', () => {
    document.body.innerHTML = inventory('')
    expect(detectItems(document)?.rows).toEqual([])
    document.body.innerHTML = sample
      .replace('<img class="blockImage" alt="">', '')
      .replace(/<td>Ready[\s\S]*?<\/td>/u, '<td></td>')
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
    ['extra body row', sample.replace('Options</button></td>', 'Options</button></td></tr><tr>')],
    ['duplicate identity', sample.replaceAll('"22"', '"11"')],
    ['mismatched checkbox', sample.replace('value="11"', 'value="88"')],
    ['extra checkbox', sample.replace('value="11">', 'value="11"><input type="checkbox">')],
    ['merged cell', sample.replace('<td>Ready', '<td rowspan="2">Ready')],
    ['missing label', sample.replace('Rivet', '')],
    ['ambiguous type', sample.replace('<a>Field', '<a>Another</a><a>Field')],
    ['ambiguous image', sample.replace('alt="">', 'alt=""><img class="blockImage" alt="">')],
    ['unrecognized location', sample.replace('inventory_location', 'unknown')],
  ])('does not enhance a page with %s', (_reason, markup) => {
    document.body.innerHTML = markup
    expect(detectItems(document)).toBeNull()
  })
})
