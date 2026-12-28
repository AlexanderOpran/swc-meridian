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

interface Line extends ItemStatus {
  /** The part that the game emphasizes, which is a name. */
  name: string
  link: HTMLAnchorElement | null
}

/** Preserve explicit line breaks without scraping editor values, tooltip text or attributes. */
function readLines(root: Element): Line[] {
  const result: Line[] = []
  let line = ''
  let warning = false
  let name = ''
  let link: HTMLAnchorElement | null = null
  // Meridian draws these cells anew and keeps the game's own words out of sight. They still count.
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
    // A break separates two facts even where a layout sets them side by side.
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
/** The game starts with the sector. A player wants the nearest world first, and where on it. */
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

/** The game writes these as “Quartermaster: None”, each with an editor of its own. */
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
  const nameLabel =
    single(labels.querySelectorAll(':scope > strong .textInlineEdit')) ??
    // An editor can take the place of the words it edits.
    labels.querySelector(':scope > strong:has(input, textarea)')
  if (!nameLabel || pictures.length > 1) return null
  const art = pictures[0] ?? null
  // The observer drops changed rows from the cache. Always recheck structural identity.
  const key = localKey(check)
  if (cached?.row === row && cached.key === key && cached.art === art) return cached
  // While the game edits a name in place, the row still says which item it is.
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
 * The value that narrows this list, in the game's own words. Read it together with the rows:
 * a value that is chosen but not applied has not changed them yet.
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

// The player's own gear, what is assigned to them and what they carry share one page. Allow the
// native brackets, an optional count and decorative chevrons. An extra word can change whose
// inventory this is, even if the core label matches.
function personalTab(tab: Element): boolean {
  let label = lines(tab).join(' ').trim()
  if (
    (label.startsWith('[') && label.endsWith(']')) ||
    (label.startsWith('‹') && label.endsWith('›'))
  )
    label = label.slice(1, -1).trim()
  return /^my\s+(?:owned|assigned|carried)\s+items(?:\s*\(\d+(?:,\d{3})*\))?$/i.test(label)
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
  // The headings of the plan are a caption of Meridian's own. Any other one is a page nobody knows.
  const caption = table.caption?.hasAttribute('data-meridian-owned') ? table.caption : null
  const content = readItemTable(table, undefined, caption)
  return content ? { root, form, table, ...content } : null
}
