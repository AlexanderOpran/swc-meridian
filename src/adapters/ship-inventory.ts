import type { Ship } from '../features/inventory/model'

export interface ShipRow {
  row: HTMLTableRowElement
  check: HTMLInputElement
  cells: Record<Column, HTMLTableCellElement>
  art: HTMLImageElement | HTMLCanvasElement | null
  ship: Ship
}

export interface Inventory {
  main: HTMLElement
  heading: HTMLHeadingElement
  form: HTMLFormElement
  table: HTMLTableElement
  header: HTMLTableRowElement
  columns: Column[]
  rows: ShipRow[]
}

const columnNames = ['select', 'ship', 'system', 'cargo', 'hull', 'status'] as const
export type Column = (typeof columnNames)[number]

function text(node: Element | undefined | null): string {
  return node?.textContent?.trim().replace(/\s+/gu, ' ') ?? ''
}

function single<T extends Element>(nodes: ArrayLike<T>): T | null {
  return nodes.length === 1 ? (nodes[0] ?? null) : null
}

function pair(cell: HTMLTableCellElement): [string, string] {
  const main = cell.querySelector('strong, a, b')
  return [text(main ?? cell), main ? text(cell.querySelector('small')) : '']
}

function mapColumns(header: HTMLTableRowElement): Column[] | null {
  const columns: Column[] = []
  for (const cell of header.cells) {
    if (cell.hasAttribute('data-meridian-owned')) continue
    if (cell.colSpan !== 1 || cell.rowSpan !== 1 || cell.tagName !== 'TH') return null
    const name =
      text(cell).toLowerCase() || (cell.querySelector('input[type="checkbox"]') ? 'select' : '')
    const column = columnNames.find((known) => known === name)
    if (!column || columns.includes(column)) return null
    columns.push(column)
  }
  return columns.length === columnNames.length ? columns : null
}

function readShip(row: HTMLTableRowElement, columns: readonly Column[]): ShipRow | null {
  const nativeCells = Array.from(row.cells).filter(
    (cell) => !cell.hasAttribute('data-meridian-owned'),
  )
  if (
    nativeCells.length !== columns.length ||
    nativeCells.some((cell) => cell.colSpan !== 1 || cell.rowSpan !== 1)
  )
    return null
  const [select, ship, system, cargo, hull, status] = columnNames.map(
    (name) => nativeCells[columns.indexOf(name)],
  )
  if (!select || !ship || !system || !cargo || !hull || !status) return null
  const check = single(select.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
  const [name, model] = pair(ship)
  const [location, position] = pair(system)
  // The checkbox value tells rows apart in memory. It is no proof of identity for a saved note.
  if (!check || !name || !check.hasAttribute('value') || !check.value.trim()) return null
  const art = single(ship.querySelectorAll<HTMLImageElement | HTMLCanvasElement>('img, canvas'))
  return {
    row,
    check,
    art,
    cells: { select, ship, system, cargo, hull, status },
    ship: {
      key: check.value,
      name,
      model,
      system: location,
      position,
      cargo: text(cargo),
      hull: text(hull),
      status: text(status),
      warning: !!status.querySelector('[role="alert"], strong, .warning'),
      selected: check.checked,
      artwork: art !== null,
    },
  }
}

/** Reads all rows and reuses cached ones. Null when a row can't be read or two share a key. */
export function readRows(
  table: HTMLTableElement,
  columns: readonly Column[],
  cache?: ReadonlyMap<HTMLTableRowElement, ShipRow>,
): ShipRow[] | null {
  const body = single(table.tBodies)
  if (!body) return null
  const rows: ShipRow[] = []
  const keys = new Set<string>()
  for (const row of body.rows) {
    const record = cache?.get(row) ?? readShip(row, columns)
    if (!record || keys.has(record.ship.key)) return null
    keys.add(record.ship.key)
    rows.push(
      record.check.checked === record.ship.selected
        ? record
        : { ...record, ship: { ...record.ship, selected: record.check.checked } },
    )
  }
  return rows
}

/**
 * Reads the fictional page “Ship inventory”: one form with one table of six known columns. Any
 * mismatch returns null and leaves the form as it is.
 */
export function detectInventory(document: Document): Inventory | null {
  const main = single(document.querySelectorAll<HTMLElement>('main'))
  if (!main) return null
  const heading = single(main.querySelectorAll<HTMLHeadingElement>(':scope > h1'))
  if (!heading || !/^ship inventory$/i.test(text(heading))) return null
  const form = single(main.querySelectorAll<HTMLFormElement>(':scope > form'))
  if (!form) return null
  const table = single(form.querySelectorAll<HTMLTableElement>(':scope > table'))
  if (!table || table.tFoot || !table.tHead || table.hidden || table.querySelector('table'))
    return null
  const header = single(table.tHead.rows)
  if (!header) return null
  const columns = mapColumns(header)
  if (!columns) return null
  const rows = readRows(table, columns)
  return rows ? { main, heading, form, table, header, columns, rows } : null
}
