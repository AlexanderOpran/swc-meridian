import type { ItemStatus } from '../features/items/model'

export interface ItemRow {
  key: number
  row: HTMLTableRowElement
  check: HTMLInputElement
  art: HTMLImageElement | null
  name: string
  type: string
  status: ItemStatus[]
  location: string[]
}

export interface ItemTable {
  header: HTMLTableRowElement
  rows: ItemRow[]
  concealed: HTMLInputElement[]
}

export interface ItemInventory extends ItemTable {
  root: HTMLDivElement
  form: HTMLFormElement
  table: HTMLTableElement
}

const headings = ['select', 'type', 'assign to', 'location', 'status', '', 'options']

// Keep real IDs inside this adapter. A native sort or rename keeps the same
// key, while a game update recycling a checkbox for different gear retires it.
const identities = new WeakMap<HTMLInputElement, { value: string; key: number }>()
let sequence = 0
function localKey(check: HTMLInputElement): number {
  const prior = identities.get(check)
  if (prior?.value === check.value) return prior.key
  const key = ++sequence
  identities.set(check, { value: check.value, key })
  return key
}

function single<T extends Element>(nodes: ArrayLike<T>): T | null {
  return nodes.length === 1 ? (nodes[0] ?? null) : null
}

/** Preserve explicit line breaks without scraping editor values, tooltip text or attributes. */
function readLines(root: Element): ItemStatus[] {
  const result: ItemStatus[] = []
  let line = ''
  let warning = false
  function flush() {
    const text = line.trim().replace(/\s+/gu, ' ')
    if (text) result.push({ text, warning })
    line = ''
    warning = false
  }
  function visit(element: Element, inherited = false) {
    if (
      element.matches(
        'script, style, template, noscript, input, select, textarea, button, [contenteditable], [hidden], .hidden, [aria-hidden="true" i], [role="tooltip"], [data-meridian-owned]',
      )
    )
      return
    const style =
      element.ownerDocument.defaultView?.getComputedStyle(element) ??
      (element instanceof HTMLElement ? element.style : undefined)
    if (
      style?.display === 'none' ||
      style?.visibility === 'hidden' ||
      style?.visibility === 'collapse'
    )
      return
    if (element.tagName === 'BR') {
      flush()
      return
    }
    const alert = inherited || element.matches('.warning, [role="alert"]')
    for (const child of element.childNodes) {
      if (child instanceof Element) visit(child, alert)
      else if (child.nodeType === Node.TEXT_NODE) {
        line += child.textContent ?? ''
        if (alert && child.textContent?.trim()) warning = true
      }
    }
  }
  visit(root)
  flush()
  return result
}

function lines(root: Element): string[] {
  return readLines(root).map((line) => line.text)
}

/** Only the game's visible selection announcements can describe off-page scope. */
export function selectionNotices(form: HTMLFormElement) {
  const messages = form.querySelectorAll<HTMLElement>(
    ':scope > .tableheader:is(#divSelectMsg, #inventory-page-selected, #inventory-page-selected-too-big, #inventory-all-selected)',
  )
  return Array.from(messages, (element) => ({
    element,
    text: () => lines(element).join(' '),
  }))
}

function regularCells(row: HTMLTableRowElement): boolean {
  return (
    row.cells.length === headings.length &&
    Array.from(row.cells).every(
      (cell) => cell.tagName === 'TD' && cell.colSpan === 1 && cell.rowSpan === 1,
    )
  )
}

function excluded(node: HTMLElement) {
  if (node.hidden || node.classList.contains('hidden') || node.style.display === 'none') return true
  const style = node.ownerDocument.defaultView?.getComputedStyle(node)
  return (
    style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse'
  )
}

function readItem(row: HTMLTableRowElement, cached?: ItemRow): ItemRow | null {
  if (
    !row.matches('tr.inventory_entity_row:is(.odd, .even)[data-id][data-name][data-typename]') ||
    !regularCells(row)
  )
    return null
  const [select, image, labels, location, status, icons] = row.cells
  if (
    !select ||
    !image?.matches('.inventory_image') ||
    !labels ||
    !location?.matches('.inventory_location') ||
    !status ||
    !icons?.matches('.inventoryStatusIcons')
  )
    return null

  const check = single(select.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
  if (
    !check?.matches('.id-selector') ||
    !check.hasAttribute('value') ||
    !check.value.trim() ||
    check.value !== row.dataset.id
  )
    return null
  const pictures = image.querySelectorAll<HTMLImageElement>(':scope > a > img.blockImage')
  const typeLink = single(labels.querySelectorAll(':scope > a'))
  const nameLabel = single(labels.querySelectorAll(':scope > strong .textInlineEdit'))
  if (!typeLink || !nameLabel || pictures.length > 1) return null
  const art = pictures[0] ?? null
  // The observer drops changed rows from the cache. Always recheck structural identity.
  const key = localKey(check)
  if (cached?.row === row && cached.key === key && cached.art === art) return cached
  const name = lines(nameLabel).join(' ')
  const type = lines(typeLink).join(' ')
  if (!name || !type) return null
  return { key, row, check, art, name, type, status: readLines(status), location: lines(location) }
}

export function readItemTable(
  table: HTMLTableElement,
  cache?: ReadonlyMap<HTMLTableRowElement, ItemRow>,
  caption: HTMLTableCaptionElement | null = null,
): ItemTable | null {
  const first = table.tBodies[0]
  const form = table.parentElement
  if (
    !(form instanceof HTMLFormElement) ||
    !table.matches('table.inventory_list_table') ||
    excluded(table) ||
    table.tHead ||
    table.tFoot ||
    !first ||
    excluded(first) ||
    table.caption !== caption ||
    table.children.length !== table.tBodies.length + (caption ? 1 : 0) ||
    (caption && table.firstElementChild !== caption) ||
    first !== (caption ? caption.nextElementSibling : table.firstElementChild) ||
    table.querySelector('table')
  )
    return null
  const header = single(first.rows)
  if (
    first.children.length !== 1 ||
    !header?.matches('tr.header') ||
    excluded(header) ||
    // The grouped layout clips this heading row. Never bury native actions or filters.
    header.matches('[tabindex], [contenteditable], [onclick]') ||
    header.querySelector(
      'a, input, button, select, textarea, [tabindex], [contenteditable], [onclick], [role="button"], [role="link"]',
    ) ||
    !regularCells(header) ||
    Array.from(header.cells).some(
      (cell, index) => lines(cell).join(' ').toLowerCase() !== headings[index],
    )
  )
    return null

  const rows: ItemRow[] = []
  const concealed: HTMLInputElement[] = []
  // Reject duplicate checkbox values during validation. No identifier goes into the model.
  const seen = new Set<string>()
  for (const body of table.tBodies) {
    if (body === first) continue
    const row = single(body.rows)
    if (!row || body.children.length !== 1) return null
    // Measure visibility once. A filter may leave checked controls in this
    // form. Count those controls without reading the hidden object's details.
    if (excluded(body) || excluded(row)) {
      for (const check of row.querySelectorAll<HTMLInputElement>(
        'input.id-selector[type="checkbox"]',
      )) {
        if (check.form === form) concealed.push(check)
      }
      continue
    }
    const item = readItem(row, cache?.get(row))
    if (!item || item.check.form !== form || seen.has(item.check.value)) return null
    seen.add(item.check.value)
    rows.push(item)
  }
  return { header, rows, concealed }
}

// Allow the native brackets, an optional count and decorative chevrons. An
// extra word can change whose inventory this is, even if the core label matches.
function personalTab(tab: Element): boolean {
  let label = lines(tab).join(' ').trim()
  if (
    (label.startsWith('[') && label.endsWith(']')) ||
    (label.startsWith('‹') && label.endsWith('›'))
  )
    label = label.slice(1, -1).trim()
  return /^my\s+owned\s+items(?:\s*\(\d+(?:,\d{3})*\))?$/i.test(label)
}

/** Scope this adapter to the two matching active tabs on the player's own Items screen. */
export function detectItems(document: Document): ItemInventory | null {
  const form = single(
    document.querySelectorAll<HTMLFormElement>('div.inventory > form#inventory-form'),
  )
  const root = form?.parentElement
  if (!form || !(root instanceof HTMLDivElement)) return null
  const headers = form.querySelectorAll(':scope > .inventory_header')
  if (
    headers.length !== 2 ||
    !form.querySelector(':scope > .inventory_select') ||
    !single(form.querySelectorAll(':scope > .inventory_action_pane'))
  )
    return null
  for (const section of headers) {
    const tab = single(
      section.querySelectorAll(':scope > .inventory_middle > span > span.active > a'),
    )
    if (!tab || !personalTab(tab)) return null
  }
  const table = single(
    form.querySelectorAll<HTMLTableElement>(':scope > table.inventory_list_table'),
  )
  if (!table) return null
  const content = readItemTable(table)
  return content ? { root, form, table, ...content } : null
}
