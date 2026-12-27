import { shallowRef, type ShallowRef } from 'vue'
import { readRows, type Inventory, type ShipRow } from '../adapters/ship-inventory'
import { allShips, project, type Filters, type ShipView } from '../features/inventory/model'
import { paintArt } from './paint'
import {
  Changes,
  discardCopies,
  rememberPosition,
  restorePosition,
  symbol,
  type ReturnPoint,
} from './dom'

interface Decoration {
  record: ShipRow
  button: HTMLButtonElement
  changes: Changes
}

export interface InventoryController {
  state: ShallowRef<ShipView>
  filter: (filters: Filters) => void
  step: (delta: number) => void
  dismiss: () => void
  paint: (canvas: HTMLCanvasElement, key: string) => () => void
  dispose: () => void
}

function decorate(
  record: ShipRow,
  inspect: (key: string, keyboard: boolean, opener: HTMLButtonElement) => void,
): Decoration {
  const changes = new Changes()
  const { row, cells, ship } = record
  changes.mark(record.check, 'check')
  for (const [name, cell] of Object.entries(cells)) changes.mark(cell, 'cell', name)
  if (ship.warning) {
    changes.mark(cells.status, 'warning')
    cells.status.prepend(changes.own(symbol('warning', 16)))
  } else if (ship.status) {
    const name = ship.status.toLowerCase()
    if (name === 'in transit' || name === 'in orbit') {
      cells.status.prepend(changes.own(symbol(name === 'in transit' ? 'transit' : 'orbit', 16)))
    } else if (name === 'docked') changes.mark(cells.status, 'docked')
  }
  const action = changes.own(document.createElement('td'))
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', `Inspect ${ship.name}`)
  button.append(symbol('right', 19))
  button.addEventListener(
    'click',
    (event) => {
      event.stopPropagation()
      inspect(ship.key, event.detail === 0, button)
    },
    { signal: changes.abort.signal },
  )
  action.append(button)
  row.append(action)
  return { record, button, changes }
}

function scopeNotice(changes: Changes, control: Element | null) {
  const notice = changes.own(document.createElement('p'))
  const message = document.createElement('span')
  notice.setAttribute('data-meridian-ship-scope', '')
  notice.hidden = true
  notice.append(symbol('warning', 16), message)
  if (control) {
    notice.id = 'meridian-ship-scope-' + crypto.randomUUID()
    const description = control.getAttribute('aria-describedby')
    changes.attribute(
      control,
      'aria-describedby',
      [description, notice.id].filter(Boolean).join(' '),
    )
  }
  return {
    notice,
    show(text: string) {
      if (text === message.textContent) return
      message.textContent = text
      notice.hidden = !text
    },
  }
}

function clear(decoration: Decoration): void {
  decoration.changes.close()
  const { row } = decoration.record
  row.removeAttribute('data-meridian-inspecting')
  row.removeAttribute('data-meridian-filtered')
}

export function enhanceInventory(
  inventory: Inventory,
  rescan: () => void,
  focusDetail: () => void,
): InventoryController {
  const { main, heading, form, table, header, columns } = inventory
  const changes = new Changes()
  const signal = changes.abort.signal
  const narrow = matchMedia('(max-width: 1099px)')
  let filter = allShips
  let key = narrow.matches ? null : (inventory.rows[0]?.ship.key ?? null)
  let origin: { position: ReturnPoint; key: string } | undefined
  let rows = inventory.rows
  const decorations = new Map<HTMLTableRowElement, Decoration>()
  const snapshot = () =>
    project(
      rows.map((row) => row.ship),
      filter,
      key,
      narrow.matches,
    )
  const state = shallowRef(snapshot())
  changes.mark(main, 'inventory')
  changes.mark(heading, 'title')
  changes.mark(form, 'form')
  changes.mark(table, 'ships')
  const all = header.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (all) changes.mark(all, 'check')
  const selectionScope = scopeNotice(changes, all)
  const actionScope = scopeNotice(changes, form.querySelector(':scope > fieldset'))
  table.before(selectionScope.notice)
  table.after(actionScope.notice)
  columns.forEach((column, index) => {
    const cell = header.cells[index]
    if (cell) changes.mark(cell, 'cell', column)
  })
  const action = changes.own(document.createElement('th'))
  action.scope = 'col'
  const label = document.createElement('span')
  label.textContent = 'Inspect'
  action.append(label)
  header.append(action)

  function update(): void {
    const view = snapshot()
    filter = view.filters
    key = view.active?.key ?? null
    const visible = new Set(view.visible.map((ship) => ship.key))
    let selectable = 0
    let hidden = 0
    for (const { record, button } of decorations.values()) {
      const current = key === record.ship.key
      const filtered = !visible.has(record.ship.key)
      if (all && !record.check.matches(':disabled')) {
        selectable++
        if (filtered) hidden++
      }
      record.row.toggleAttribute('data-meridian-filtered', filtered)
      record.row.toggleAttribute('data-meridian-inspecting', current)
      if (current) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    }
    // Filtering changes presentation only. The original form still owns both operations.
    selectionScope.show(
      all && hidden
        ? `${all.checked ? 'Clear all' : 'Select all'} affects ${selectable} ${selectable === 1 ? 'ship' : 'ships'}, including ${hidden} hidden.`
        : '',
    )
    actionScope.show(
      view.concealedSelections
        ? `${view.selected} ${view.selected === 1 ? 'ship' : 'ships'} selected, including ${view.concealedSelections} hidden.`
        : '',
    )
    main.toggleAttribute('data-meridian-detail', !!view.active)
    state.value = view
  }

  function inspect(id: string, keyboard: boolean, opener: HTMLButtonElement) {
    origin = { position: rememberPosition(opener), key: id }
    key = id
    update()
    if (narrow.matches) window.scrollTo({ top: 0, behavior: 'instant' })
    if (narrow.matches || keyboard) focusDetail()
  }

  function dismiss() {
    const previous = origin ?? { key, position: rememberPosition(null) }
    origin = undefined
    key = null
    update()
    const target = Array.from(decorations.values()).find(
      (item) => item.record.ship.key === previous.key,
    )
    const button =
      target && !target.record.row.hasAttribute('data-meridian-filtered') ? target.button : null
    restorePosition(previous.position, button)
  }

  function reconcile(next: ShipRow[]) {
    const alive = new Set(next.map((item) => item.row))
    for (const [row, decoration] of decorations) {
      if (!alive.has(row)) {
        clear(decoration)
        decorations.delete(row)
      }
    }
    for (const item of next) {
      const old = decorations.get(item.row)
      if (old) old.record = item
      else decorations.set(item.row, decorate(item, inspect))
    }
    rows = next
    update()
  }

  function observe() {
    observer.observe(table, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: [
        'checked',
        'disabled',
        'type',
        'value',
        'hidden',
        'class',
        'role',
        'src',
        'colspan',
        'rowspan',
      ],
    })
  }

  const observer = new MutationObserver((records) => {
    discardCopies(records)
    // Frameworks can write the same checkbox value on every render. Replacing its row
    // decoration would discard focus even though its display model has not changed.
    const changed = records.filter(
      ({ target, attributeName, oldValue }) =>
        !attributeName ||
        !(target instanceof Element) ||
        target.getAttribute(attributeName) !== oldValue,
    )
    if (!changed.length) return
    observer.disconnect()
    if (
      table.hidden ||
      table.tFoot ||
      table.tHead?.rows.length !== 1 ||
      table.tHead.rows[0] !== header
    ) {
      rescan()
      return
    }
    const cache = new Map(rows.map((row) => [row.row, row]))
    for (const change of changed) {
      const target = change.target instanceof Element ? change.target : change.target.parentElement
      const row = target?.closest('tr')
      // Only a newly inserted subtree can introduce a nested table or a sign-in form.
      const unsafe = 'table, input[type="password"]'
      if (
        row === header ||
        Array.from(change.addedNodes).some(
          (node) => node instanceof Element && (node.matches(unsafe) || node.querySelector(unsafe)),
        )
      ) {
        rescan()
        return
      }
      if (!row) continue
      cache.delete(row)
      const decoration = decorations.get(row)
      if (decoration) clear(decoration)
      decorations.delete(row)
    }
    const next = readRows(table, columns, cache)
    if (!next) {
      rescan()
      return
    }
    reconcile(next)
    observe()
  })

  function syncSelection() {
    if (signal.aborted) return
    const next = rows.map((item) =>
      item.ship.selected === item.check.checked
        ? item
        : { ...item, ship: { ...item.ship, selected: item.check.checked } },
    )
    if (next.some((item, index) => item !== rows[index])) reconcile(next)
  }

  reconcile(rows)
  observe()
  form.addEventListener('change', () => queueMicrotask(syncSelection), { signal })
  form.addEventListener('reset', () => queueMicrotask(syncSelection), { signal })
  narrow.addEventListener(
    'change',
    () => {
      origin = undefined
      key = narrow.matches ? null : (state.value.visible[0]?.key ?? null)
      update()
    },
    { signal },
  )
  return {
    state,
    filter(next) {
      origin = undefined
      filter = next
      if (!narrow.matches && !state.value.visible.length) key = rows[0]?.ship.key ?? null
      update()
    },
    step(delta) {
      const { visible } = state.value
      const next = visible[visible.findIndex((item) => item.key === key) + delta]
      if (!next) return
      key = next.key
      update()
      if (!narrow.matches) {
        const match = rows.find((row) => row.ship.key === key)
        match?.row.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
    },
    dismiss,
    paint(canvas, id) {
      return paintArt(rows.find((item) => item.ship.key === id)?.art ?? null, canvas)
    },
    dispose() {
      observer.disconnect()
      for (const decoration of decorations.values()) clear(decoration)
      decorations.clear()
      main.removeAttribute('data-meridian-detail')
      changes.close()
    },
  }
}
