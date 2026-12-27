import { shallowRef, type ShallowRef } from 'vue'
import { reviewing } from '../build-mode'
import type { GameFrame } from '../adapters/game-shell'
import { readItemTable, type ItemInventory, type ItemRow, type ItemTable } from '../adapters/items'
import { projectItems, type Item, type ItemView, type Inspection } from '../features/items/model'
import {
  Changes,
  discardCopies,
  rememberPosition,
  restorePosition,
  symbol,
  type ReturnPoint,
  type Surface,
} from './dom'
import { paintArt } from './paint'
import { selectionScope } from './item-scope'

export interface ItemsController {
  state: ShallowRef<ItemView>
  detail: HTMLElement
  pinned: ShallowRef<boolean>
  search: (query: string) => void
  inspect: (inspection: Inspection, opener?: HTMLElement) => void
  close: () => void
  paint: (canvas: HTMLCanvasElement, key: number, thumbnail?: boolean) => () => void
  dispose: () => void
}

interface Entry {
  key: number
  source: ItemRow
  button: HTMLButtonElement
  dispose: () => void
}

function decorate(source: ItemRow, key: number, inspect: ItemsController['inspect']): Entry {
  const { row, check, name } = source
  const changes = new Changes()
  changes.mark(check, 'check')
  const button = changes.own(document.createElement('button'))
  button.type = 'button'
  const label = document.createElement('span')
  label.textContent = 'Inspect'
  button.append(symbol('search', 17), label)
  button.setAttribute('aria-label', `Inspect ${name}`)
  button.addEventListener(
    'click',
    (event) => {
      // This local control must never bubble into the game's delegated row action.
      event.stopPropagation()
      inspect({ kind: 'item', key }, button)
    },
    { signal: changes.abort.signal },
  )
  if (
    !check.hasAttribute('aria-label') &&
    !check.hasAttribute('aria-labelledby') &&
    !check.labels?.length
  ) {
    changes.supply(check, 'aria-label', `Select ${name}`)
  }
  row.cells[1]?.append(button)
  return {
    key,
    source,
    button,
    dispose() {
      row.removeAttribute('data-meridian-match')
      row.removeAttribute('data-meridian-inspecting')
      changes.close()
    },
  }
}

function toItem({ key, source }: Entry): Item {
  const { name, type, status, location, art, check } = source
  return { key, name, type, status, location, selected: check.checked, artwork: !!art }
}

/** Highlight matches in place. Native bulk actions must keep their original set of rows. */
export function enhanceItems(
  binding: ItemInventory,
  surface: Surface,
  detail: Surface,
  rescan: () => void,
  frame: GameFrame | null,
): ItemsController {
  const { root, form, table, header } = binding
  const changes = new Changes()
  const { signal } = changes.abort
  const state = shallowRef(projectItems([], '', null))
  const column = frame?.column ?? null
  const pinned = shallowRef(false)
  let wide = !!column && column.clientWidth >= 1160
  const showScope = selectionScope(form, changes, scheduleSelection)
  let entries: Entry[] = []
  const byKey = new Map<number, Entry>()
  let concealed: HTMLInputElement[] = []
  const hiddenCount = () => concealed.reduce((count, check) => count + Number(check.checked), 0)
  let query = ''
  let inspection: Inspection | null = null
  let previous: ReturnPoint | undefined
  let beforeComparison: { item: Inspection; origin: ReturnPoint | undefined } | undefined
  changes.mark(root, 'items')
  changes.mark(table, 'item-list')
  changes.mark(form, 'item-form')
  if (frame && binding.rows.length) {
    const skip = changes.own(document.createElement('button'))
    skip.type = 'button'
    skip.textContent = 'Skip to items'
    changes.mark(skip, 'skip')
    skip.addEventListener(
      'click',
      () => {
        const first = entries.find((entry) => !entry.source.check.disabled)?.source.check
        const target = first ?? entries[0]?.button ?? surface.container.querySelector('input')
        target?.focus({ preventScroll: true })
        if (target) table.scrollIntoView({ block: 'start', behavior: 'instant' })
      },
      { signal },
    )
    frame.grid.before(skip)
  }
  for (const check of form.querySelectorAll(':scope > .inventory_header input[type="checkbox"]')) {
    changes.mark(check, 'check')
  }
  if (!table.hasAttribute('aria-label') && !table.hasAttribute('aria-labelledby')) {
    changes.supply(table, 'aria-label', 'My owned items')
  }
  for (const cell of header.cells) {
    changes.supply(cell, 'role', 'columnheader')
    if (!cell.textContent?.trim() && !cell.hasAttribute('aria-label')) {
      changes.supply(cell, 'aria-label', 'Status icons')
    }
    if (!cell.textContent?.trim()) {
      const label = changes.own(document.createElement('span'))
      label.textContent = 'Status icons'
      cell.append(label)
    }
  }

  function restore(saved: ReturnPoint | undefined) {
    if (!saved) return
    queueMicrotask(() => {
      if (signal.aborted) return
      const target = saved.opener?.isConnected
        ? saved.opener
        : surface.container.querySelector('input')
      restorePosition(saved, target)
    })
  }

  function focusedInspection() {
    return (
      detail.container.querySelector<HTMLElement>('.item-inspection :focus') ??
      surface.container.querySelector<HTMLElement>('.item-inspection :focus')
    )
  }

  function update() {
    const view = projectItems(entries.map(toItem), query, inspection, hiddenCount())
    // Check focus before hiding a pinned panel. A native editor may already be active.
    const dismissed = inspection && !view.comparing && !view.active
    const returnFocus = dismissed && focusedInspection()
    const matches = new Set(view.matches.map((item) => item.key))
    const searching = query.trim().length > 0
    for (const { key, source, button } of entries) {
      source.row.toggleAttribute('data-meridian-match', searching && matches.has(key))
      source.row.toggleAttribute('data-meridian-inspecting', view.active?.key === key)
      if (view.active?.key === key) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    }
    pinned.value = wide && !!view.active
    detail.host.toggleAttribute('data-meridian-pinned', pinned.value)
    if (reviewing)
      table.toggleAttribute(
        'data-meridian-browsing',
        !!query || view.comparing || !!(previous && view.active),
      )
    state.value = view
    showScope(view.selected.length, view.hiddenChecks)
    if (dismissed) {
      inspection = null
      beforeComparison = undefined
      if (returnFocus) restore(previous)
      previous = undefined
    }
  }

  function inspect(next: Inspection, opener?: HTMLElement) {
    const stepping = !!inspection && !opener
    beforeComparison =
      next.kind === 'comparison' && inspection?.kind === 'item'
        ? { item: inspection, origin: previous }
        : undefined
    if (!stepping) previous = rememberPosition(opener ?? null)
    inspection = next
    update()
    queueMicrotask(() => {
      if (signal.aborted || !inspection) return
      const targetPanel = pinned.value ? detail : surface
      const back = targetPanel.container.querySelector<HTMLButtonElement>('.return-to-list')
      if (pinned.value && next.kind === 'item') {
        const row = byKey.get(next.key)?.source.row
        row?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
        detail.host.scrollTop = 0
      }
      if (stepping) {
        const focused = targetPanel.host.shadowRoot?.activeElement
        if (!focused?.matches('.step-controls button:enabled')) {
          const target = targetPanel.container.querySelector<HTMLButtonElement>(
            '.step-controls button:enabled',
          )
          ;(target ?? back)?.focus({ preventScroll: true })
        }
        return
      }
      back?.focus({ preventScroll: true })
      if (back && !pinned.value)
        surface.host.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }

  function reconcile({ rows, concealed: hidden }: ItemTable) {
    concealed = hidden
    const remaining = new Map(entries.map((entry) => [entry.source.row, entry]))
    entries = rows.map((row) => {
      const current = remaining.get(row.row)
      remaining.delete(row.row)
      if (
        current &&
        current.key === row.key &&
        current.button.parentElement === row.row.cells[1] &&
        current.source.name === row.name
      ) {
        current.source = row
        return current
      }
      current?.dispose()
      return decorate(row, row.key, inspect)
    })
    for (const removed of remaining.values()) removed.dispose()
    byKey.clear()
    for (const entry of entries) byKey.set(entry.key, entry)
    update()
  }

  function observe() {
    observer.observe(table, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: [
        'class',
        'id',
        'hidden',
        'data-id',
        'data-typename',
        'data-name',
        'src',
        'type',
        'form',
        'checked',
        'value',
        'colspan',
        'rowspan',
        'disabled',
        'aria-hidden',
        'role',
        'style',
      ],
    })
  }
  const observer = new MutationObserver((records) => {
    if (signal.aborted) return
    discardCopies(records)
    const dirty = records.filter(
      (record) =>
        !(
          record.attributeName &&
          record.target instanceof Element &&
          record.oldValue === record.target.getAttribute(record.attributeName)
        ),
    )
    if (!dirty.length) return
    const cache = new Map(entries.map((entry) => [entry.source.row, entry.source]))
    for (const record of dirty) {
      const node = record.target instanceof Element ? record.target : record.target.parentElement
      const row = node?.closest('tr')
      if (row === header || !table.contains(header)) {
        rescan()
        return
      }
      if (row) cache.delete(row)
    }
    const next = readItemTable(table, cache)
    if (!next || next.header !== header) {
      rescan()
      return
    }
    observer.disconnect()
    reconcile(next)
    observe()
  })
  let queued = false
  function scheduleSelection() {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (signal.aborted) return
      if (
        hiddenCount() !== state.value.hiddenChecks ||
        entries.some(
          (entry, index) => entry.source.check.checked !== state.value.items[index]?.selected,
        )
      )
        update()
    })
  }
  for (const event of ['change', 'reset', 'click']) {
    form.addEventListener(event, scheduleSelection, { signal })
  }
  reconcile(binding)
  const first = entries[0]
  if (wide && first) {
    inspection = { kind: 'item', key: first.key }
    update()
  }
  // Measure the inventory column, not the whole browser. A player's native
  // navigation rail can claim different amounts of the available width.
  const resize =
    column && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(([entry]) => {
          if (!entry || signal.aborted) return
          const next = entry.contentRect.width >= 1160
          if (wide === next) return
          wide = next
          const focused = focusedInspection()
          if (!wide && !previous && !focused) inspection = null
          update()
          if (focused && state.value.active) {
            queueMicrotask(() => {
              if (signal.aborted) return
              const panel = pinned.value ? detail : surface
              if (focused.isConnected) focused.focus()
              else panel.container.querySelector<HTMLButtonElement>('.return-to-list')?.focus()
            })
          }
        })
      : null
  if (column) resize?.observe(column)
  observe()

  return {
    state,
    detail: detail.container,
    pinned,
    inspect,
    search(value) {
      query = value
      update()
    },
    close() {
      const current = entries.find((entry) => entry.key === state.value.active?.key)
      const saved = previous ?? rememberPosition(current?.button ?? null)
      inspection = wide ? (beforeComparison?.item ?? null) : null
      previous = inspection ? beforeComparison?.origin : undefined
      beforeComparison = undefined
      update()
      restore(saved)
    },
    paint(canvas, key, thumbnail) {
      return paintArt(byKey.get(key)?.source.art, canvas, thumbnail)
    },
    dispose() {
      observer.disconnect()
      resize?.disconnect()
      if (reviewing) table.removeAttribute('data-meridian-browsing')
      for (const entry of entries) entry.dispose()
      changes.close()
    },
  }
}
