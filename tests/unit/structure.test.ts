import { afterEach, describe, expect, it } from 'vitest'
import { detectItems } from '../../src/adapters/items'
import { needsRebuild } from '../../src/integration/structure'

const heading = `<div class="inventory_header"><div class="inventory_middle">
  <span><span class="active"><a href="?mode=owned">[My Owned Items]</a></span>
    <a href="?mode=assigned">[My Assigned Items]</a></span><br>
  <span class="active">[ 1 - 1 ]</span>
</div></div>`

const page = `<div class="inventory"><form id="inventory-form">
  ${heading}<div class="inventory_select"></div>
  <table class="inventory_list_table">
    <tbody><tr class="header">
      <td>Select</td><td>Type</td><td>Assign To</td><td>Location</td>
      <td>Status</td><td></td><td>Options</td>
    </tr></tbody>
    <tbody><tr class="inventory_entity_row odd" data-id="11" data-name="Rivet"
      data-typename="Field kit">
      <td><input class="id-selector" type="checkbox" value="11"></td>
      <td class="inventory_image"><a><img class="blockImage" alt=""></a></td>
      <td>ID# <a href="/members/inventory2/jump.php?entity[]=12:11">11</a><br>
        <strong><span><span class="textInlineEdit">Rivet</span></span></strong></td>
      <td class="inventory_location">Stored in: Light Freighter</td>
      <td>Slot: Belt</td>
      <td class="inventoryStatusIcons"></td>
      <td></td>
    </tr></tbody>
  </table>
  <div class="inventory_action_pane"></div>${heading}
</form></div>`

function one<T extends Element>(selector: string, kind: new () => T): T {
  const found = document.querySelector(selector)
  if (!(found instanceof kind)) throw new Error('Missing ' + selector)
  return found
}

/** Change the page the way the game would, and ask whether that calls for a fresh start. */
function rebuilds(change: () => void, active = true) {
  const observer = new MutationObserver(() => {})
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
  })
  change()
  const records = observer.takeRecords()
  observer.disconnect()
  expect(records.length).toBeGreaterThan(0)
  const table = active ? one('table', HTMLTableElement) : undefined
  return records.some((record) =>
    needsRebuild(record, table, false, () => detectItems(document) !== null),
  )
}

const range = () => one('.inventory_middle > .active', HTMLSpanElement)
const tab = () => one('.inventory_middle > span > .active', HTMLSpanElement)
const owned = () => one('.inventory_middle > span > .active > a', HTMLAnchorElement)

describe('what calls for a fresh start on the Items page', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  function open() {
    document.body.innerHTML = page
    expect(detectItems(document)).not.toBeNull()
  }

  it('keeps everything when only the words of the range change', () => {
    open()
    expect(
      rebuilds(() => {
        const words = range().firstChild
        if (words) words.nodeValue = '[ 1 - 9 ]'
      }),
    ).toBe(false)
    expect(
      rebuilds(() => {
        range().textContent = '[ 1 - 4 ]'
      }),
    ).toBe(false)
  })

  it('reads the list again under the headings that Meridian adds, and under no others', () => {
    open()
    const caption = one('table', HTMLTableElement).createCaption()
    const change = (words: string) => () => {
      range().textContent = words
    }
    expect(rebuilds(change('[ 1 - 3 ]'))).toBe(true)
    caption.setAttribute('data-meridian-owned', '')
    expect(rebuilds(change('[ 1 - 2 ]'))).toBe(false)
  })

  it('starts again when the list can no longer be read, whatever changed', () => {
    open()
    tab().className = ''
    expect(
      rebuilds(() => {
        range().textContent = '[ 1 - 9 ]'
      }),
    ).toBe(true)
  })

  it('starts again for a range on a page without an active list', () => {
    open()
    expect(
      rebuilds(() => {
        range().textContent = '[ 1 - 9 ]'
      }, false),
    ).toBe(true)
  })

  it.each<[string, () => void]>([
    ['the active tab changes', () => tab().classList.remove('active')],
    [
      'the words of a tab change',
      () => {
        owned().textContent = '[Faction Items]'
      },
    ],
    ['the target of a tab changes', () => owned().setAttribute('href', '?mode=faction')],
    ['a link arrives in the range', () => range().append(document.createElement('a'))],
    ['the range is replaced as a whole', () => range().replaceWith(document.createElement('span'))],
    ['the range loses its class', () => range().removeAttribute('class')],
    [
      'a password field arrives',
      () => {
        const field = document.createElement('input')
        field.type = 'password'
        one('table td:last-child', HTMLTableCellElement).append(field)
      },
    ],
  ])('starts again when %s', (_, change) => {
    open()
    expect(rebuilds(change)).toBe(true)
  })
})
