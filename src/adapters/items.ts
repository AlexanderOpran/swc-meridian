import type { ItemStatus, Note, Stop } from '../features/items/model'
import { safeDestination } from './navigation'
import { factOf, isBlank } from './swc'

export interface ItemRow {
  key: number
  row: HTMLTableRowElement
  check: HTMLInputElement
  art: HTMLImageElement | null
  name: string
  type: string
  notes: Note[]
  status: ItemStatus[]
  location: Stop[]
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

// Real ids never leave this adapter. A row keeps its key when the game sorts or renames it. It gets
// a new one when the game reuses its checkbox for another item.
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

interface Line extends ItemStatus {
  /** The text in `<em>`, which the game uses for names. */
  name: string
  link: HTMLAnchorElement | null
}

/** Splits a cell at its line breaks. Form fields, tooltips and hidden parts are skipped. */
function readLines(root: Element): Line[] {
  const result: Line[] = []
  let line = ''
  let warning = false
  let name = ''
  let link: HTMLAnchorElement | null = null
  // Meridian hides the game's words in cells that it draws itself. They still have to be read.
  const drawn = !!root.closest('[data-meridian-drawn]')
  function flush() {
    const text = line.trim().replace(/\s+/gu, ' ')
    if (text) result.push({ text, warning, name: name.trim().replace(/\s+/gu, ' '), link })
    line = ''
    warning = false
    name = ''
    link = null
  }
  function visit(element: Element, inherited = false) {
    if (
      element.matches(
        'script, style, template, noscript, input, select, textarea, button, [contenteditable], [hidden], .hidden, [aria-hidden="true" i], [role="tooltip"], [data-meridian-owned]',
      )
    )
      return
    // A break separates two facts even when a layout hides it to put them side by side.
    if (element.tagName === 'BR') {
      flush()
      return
    }
    const style =
      (drawn ? undefined : element.ownerDocument.defaultView?.getComputedStyle(element)) ??
      (element instanceof HTMLElement ? element.style : undefined)
    if (
      style?.display === 'none' ||
      style?.visibility === 'hidden' ||
      style?.visibility === 'collapse'
    )
      return
    const alert = inherited || element.matches('.warning, [role="alert"]')
    if (element.tagName === 'EM') name ||= element.textContent ?? ''
    if (element instanceof HTMLAnchorElement) link ??= element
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

const roles: readonly [Stop['role'], RegExp][] = [
  ['carrier', /^(?:carried|held|worn|equipped) by$/iu],
  ['craft', /^(?:passenger|docked|stored|cargo|inside|aboard|onboard|located)\b/iu],
  ['room', /^room$/iu],
  ['world', /^(?:surface|ground|atmosphere|orbit|planet|system|sector)$/iu],
]
/** From the nearest place outward. The game lists them the other way round. */
const outward = ['planet', 'surface', 'ground', 'atmosphere', 'orbit', 'system', 'sector']
const distance = ({ role, label }: Stop) =>
  role === 'world' ? outward.indexOf(label.toLowerCase()) : -1

function readStop({ text, name: emphasized, link }: Line): Stop {
  const { label, value } = factOf(text)
  const role = roles.find(([, words]) => words.test(label))?.[0] ?? 'place'
  const href = link?.hasAttribute('href') && safeDestination(link) ? link.href : ''
  const fresh = link?.target === '_blank'
  if (role === 'world') {
    const [, name = '', note = ''] = /^(.*?)\s*(?:\(([^()]*)\))?$/u.exec(value) ?? []
    return { role, label, name, note, href, fresh }
  }
  const plain = value.replace(/\s*\(#\d+\)$/u, '')
  const name = emphasized && plain.endsWith(emphasized) ? emphasized : plain
  return { role, label, name, note: plain.slice(0, plain.length - name.length).trim(), href, fresh }
}

function readLocation(cell: Element): Stop[] {
  return readLines(cell)
    .map(readStop)
    .sort((a, b) => distance(a) - distance(b))
}

/** Reads lines such as “Quartermaster: None”. Each value has its own inline editor. */
function readNotes(cell: Element): Note[] {
  const notes: Note[] = []
  let label = ''
  for (const node of cell.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const words = node.textContent?.trim() ?? ''
      if (words) label = words.replace(/\s*:$/u, '')
    } else if (node instanceof Element && node.matches('span.textInlineEdit')) {
      const value = lines(node).join(' ')
      // A bare “Edit” is the control of an empty field, not its value.
      if (!isBlank(value) && !/^edit$/iu.test(value)) notes.push({ label: label || 'Group', value })
      label = ''
    } else if (node instanceof Element && node.tagName !== 'BR') label = ''
  }
  return notes
}

/** The game's messages about how much is selected. Only they know about items on other pages. */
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
  const nameLabel =
    single(labels.querySelectorAll(':scope > strong .textInlineEdit')) ??
    // While a name is edited, a field takes the place of the element that holds it.
    labels.querySelector(':scope > strong:has(input, textarea)')
  if (!nameLabel || pictures.length > 1) return null
  const art = pictures[0] ?? null
  // Changed rows are dropped from the cache. Check that this is still the same row and item.
  const key = localKey(check)
  if (cached?.row === row && cached.key === key && cached.art === art) return cached
  // While a name is edited, the attribute of the row still has it.
  const name =
    lines(nameLabel).join(' ') ||
    (nameLabel.querySelector('input, textarea, [contenteditable]')
      ? (row.dataset.name?.trim() ?? '')
      : '')
  const type = row.dataset.typename?.trim() ?? ''
  if (!name || !type) return null
  return {
    key,
    row,
    check,
    art,
    name,
    type,
    notes: readNotes(labels),
    status: readLines(status).map(({ text, warning }) => ({ text, warning })),
    location: readLocation(location),
  }
}

/**
 * The filter that narrows the list, in the game's own words. Read it together with the rows,
 * because a value that isn't applied yet has not changed them.
 */
export function readFilter(root: HTMLElement): string {
  const form = root.querySelector<HTMLFormElement>(':scope > form#filter-form')
  if (!form) return ''
  const used: string[] = []
  // The first option of a filter means everything.
  for (const { selectedIndex, selectedOptions } of form.querySelectorAll('select')) {
    if (selectedIndex > 0) used.push(selectedOptions[0]?.text.trim() ?? '')
  }
  for (const { value } of form.querySelectorAll<HTMLInputElement>(
    'input:is(:not([type]), [type="text"], [type="search"], [type="number"])',
  )) {
    if (value.trim()) used.push(value.trim())
  }
  return used.length === 1 && used[0] ? used[0] : used.length ? 'Filter on' : ''
}

/**
 * Reads the list of items. Null when it has an unknown heading, row or nested table, or when two
 * rows share a checkbox value.
 */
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
    // Meridian hides this heading row, so it must not contain a control.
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
  const seen = new Set<string>()
  for (const body of table.tBodies) {
    if (body === first) continue
    const row = single(body.rows)
    if (!row || body.children.length !== 1) return null
    // A filter can hide checked rows that still belong to the
    // form. Count them without reading them.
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

// Owned, assigned and carried items share one page. Brackets, chevrons and a count are allowed, but
// an extra word could mean another person's inventory.
function personalTab(tab: Element): boolean {
  let label = lines(tab).join(' ').trim()
  if (
    (label.startsWith('[') && label.endsWith(']')) ||
    (label.startsWith('‹') && label.endsWith('›'))
  )
    label = label.slice(1, -1).trim()
  return /^my\s+(?:owned|assigned|carried)\s+items(?:\s*\(\d+(?:,\d{3})*\))?$/i.test(label)
}

/**
 * Reads the player's own Items page. Refuses it when a tab names another inventory or when a part
 * of the form is missing or doubled.
 */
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
  // Meridian adds a caption of its own to the table. Any other caption means an unknown page.
  const caption = table.caption?.hasAttribute('data-meridian-owned') ? table.caption : null
  const content = readItemTable(table, undefined, caption)
  return content ? { root, form, table, ...content } : null
}
