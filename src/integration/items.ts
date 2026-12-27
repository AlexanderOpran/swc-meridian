import { shallowRef, type ShallowRef } from 'vue'
import { reviewing } from '../build-mode'
import type { GameFrame } from '../adapters/game-shell'
import { readItemTable, type ItemInventory, type ItemRow, type ItemTable } from '../adapters/items'
import { projectItems, type Item, type ItemView, type Inspection } from '../features/items/model'
import { bearings, neighbor } from '../features/items/wayfinding'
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
import { previewIntent } from './floating'
import { createBays } from './bays'
import { selectionScope } from './item-scope'

type Preview = { key: number; anchor: HTMLElement }

export interface ItemsController {
  state: ShallowRef<ItemView>
  grouped: ShallowRef<boolean>
  canGroup: boolean
  placeFace: (label: string) => number
  layout: (byPlace: boolean) => void
  jump: (label: string) => void
  locate: (key: number) => void
  reference: (trigger: HTMLElement) => HTMLElement
  detail: HTMLElement
  anchor: ShallowRef<HTMLElement | null>
  preview: ShallowRef<Preview | null>
  endPreview: () => void
  search: (query: string) => void
  inspect: (inspection: Inspection, opener?: HTMLElement) => void
  close: (restoreFocus?: boolean) => void
  paint: (canvas: HTMLCanvasElement, key: number, thumbnail?: boolean) => () => void
  dispose: () => void
}

interface Entry {
  key: number
  source: ItemRow
  button: HTMLButtonElement
  dispose: () => void
}

function decorate(
  source: ItemRow,
  key: number,
  inspect: ItemsController['inspect'],
  intent: (key: number, anchor: HTMLElement) => () => void,
): Entry {
  const { row, check, name } = source
  const changes = new Changes()
  changes.mark(check, 'check')
  const button = changes.own(document.createElement('button'))
  button.type = 'button'
  const label = document.createElement('span')
  label.textContent = 'Inspect'
  button.append(symbol('search', 17), label)
  button.setAttribute('aria-label', `Inspect ${name}`)
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-keyshortcuts', bearings.join(' '))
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
  const triggers: HTMLElement[] = [button]
  if (source.art && !source.art.closest('[title]')) triggers.push(source.art)
  const identity = row.cells[2]?.querySelector<HTMLElement>(':scope > strong')
  if (identity && !identity.matches('[title], :has(input, textarea, select, [contenteditable])'))
    triggers.push(identity)
  const removeIntent = triggers.map((node) => intent(key, node))
  return {
    key,
    source,
    button,
    dispose() {
      removeIntent.forEach((remove) => remove())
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
  const preview = shallowRef<Preview | null>(null)
  const anchor = shallowRef<HTMLElement | null>(null)
  let returning = false
  const showScope = selectionScope(form, changes, scheduleSelection, (opener) =>
    inspect({ kind: 'comparison' }, opener),
  )
  let entries: Entry[] = []
  const byKey = new Map<number, Entry>()
  const bays = createBays(table, changes)
  let byLocation: Entry[] = []
  let concealed: HTMLInputElement[] = []
  const hiddenCount = () => concealed.reduce((count, check) => count + Number(check.checked), 0)
  let query = ''
  let inspection: Inspection | null = null
  let previous: ReturnPoint | undefined

  table.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof HTMLButtonElement)
      )
        return
      const direction = bearings.find((key) => key === event.key)
      if (!direction || !entries.some(({ button }) => button === event.target)) return
      event.preventDefault()
      event.stopPropagation()
      // Sample layout only when the player moves. No resize cache or pointer polling.
      const visible = entries.map(({ button, source }) => ({
        button,
        box: source.row.getBoundingClientRect(),
      }))
      const origin = visible.find(({ button }) => button === event.target)
      if (!origin) return
      const next = neighbor(origin, visible, direction)
      if (!next) return
      if (next.box.top < 12 || next.box.bottom > innerHeight - 12) {
        next.button.closest('tr')?.scrollIntoView({ block: 'center', behavior: 'instant' })
      }
      next.button.focus()
    },
    { signal },
  )

  function intent(key: number, trigger: HTMLElement) {
    return previewIntent(
      trigger,
      () => {
        if (returning || inspection || !byKey.has(key)) return
        preview.value = { key, anchor: trigger }
      },
      () => {
        if (preview.value?.anchor !== trigger) return
        if (!detail.container.querySelector('[role="tooltip"]:hover')) preview.value = null
      },
    )
  }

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
      const target =
        saved.opener?.isConnected && !saved.opener.closest('[hidden]')
          ? saved.opener
          : surface.container.querySelector('input')
      returning = true
      try {
        restorePosition(saved, target)
      } finally {
        returning = false
      }
    })
  }

  function focusedInspection() {
    return (
      detail.container.querySelector<HTMLElement>('.item-inspection :focus') ??
      surface.container.querySelector<HTMLElement>('.item-inspection :focus')
    )
  }

  function update() {
    const ordered = bays.grouped.value ? byLocation : entries
    const view = projectItems(ordered.map(toItem), query, inspection, hiddenCount())
    // A native editor may own the focus when an update removes the inspected row.
    const dismissed = inspection && !view.comparing && !view.active
    const returnFocus = dismissed && focusedInspection()
    const matches = new Set(view.matches.map((item) => item.key))
    const searching = query.trim().length > 0
    for (const { key, source, button } of entries) {
      source.row.toggleAttribute('data-meridian-match', searching && matches.has(key))
      source.row.toggleAttribute('data-meridian-inspecting', view.active?.key === key)
      const expanded = view.active?.key === key
      if (button.ariaExpanded !== String(expanded)) button.ariaExpanded = String(expanded)
      if (expanded && button.ariaCurrent !== 'true') button.ariaCurrent = 'true'
      else if (!expanded && button.hasAttribute('aria-current'))
        button.removeAttribute('aria-current')
    }
    const hint = preview.value
    if (hint && (!hint.anchor.isConnected || !byKey.has(hint.key))) preview.value = null
    if (!view.active) anchor.value = null
    else if (!anchor.value?.isConnected) anchor.value = byKey.get(view.active.key)?.button ?? null
    if (reviewing)
      table.toggleAttribute(
        'data-meridian-browsing',
        !!query || view.comparing || !!(previous && view.active),
      )
    state.value = view
    showScope(view.selected.length, view.hiddenChecks)
    if (dismissed) {
      inspection = null
      if (returnFocus) restore(previous)
      previous = undefined
    }
  }

  function inspect(next: Inspection, opener?: HTMLElement) {
    preview.value = null
    const stepping = !!inspection && !opener
    if (!stepping) {
      previous = rememberPosition(opener ?? null)
      // Keep Previous and Next stationary while paging through the matches.
      anchor.value =
        next.kind === 'item'
          ? next.warnings
            ? (opener ?? null)
            : (byKey.get(next.key)?.button ?? null)
          : null
    }
    inspection = next
    update()
    queueMicrotask(() => {
      if (signal.aborted || !inspection) return
      const panel = next.kind === 'item' ? detail : surface
      const back = panel.container.querySelector<HTMLButtonElement>('.return-to-list')
      if (stepping) {
        const focused = panel.host.shadowRoot?.activeElement
        if (!focused?.matches('.item-inspection button:enabled')) {
          const target = panel.container.querySelector<HTMLButtonElement>(
            '.step-controls button:enabled',
          )
          ;(target ?? back)?.focus({ preventScroll: true })
        }
        return
      }
      back?.focus({ preventScroll: true })
      if (next.kind === 'comparison' && back) {
        const { top } = surface.host.getBoundingClientRect()
        if (top < 0 || top > 100)
          surface.host.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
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
        current.source.name === row.name &&
        current.source.art === row.art
      ) {
        current.source = row
        return current
      }
      current?.dispose()
      return decorate(row, row.key, inspect, intent)
    })
    for (const removed of remaining.values()) removed.dispose()
    byKey.clear()
    for (const entry of entries) {
      byKey.set(entry.key, entry)
      const { source } = entry
      const description = [
        source.type,
        ...source.location,
        ...source.status.map((line) => (line.warning ? 'Warning. ' : '') + line.text),
      ].join('. ')
      if (entry.button.ariaDescription !== description) entry.button.ariaDescription = description
    }
    const keys = bays.organize(entries.map(toItem), (key) => byKey.get(key)?.source.row)
    byLocation = keys.flatMap((key) => {
      const entry = byKey.get(key)
      return entry ? [entry] : []
    })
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
        'tabindex',
        'contenteditable',
        'onclick',
        'href',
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
    const next = readItemTable(table, cache, bays.caption)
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
        (bays.grouped.value ? byLocation : entries).some(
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
  observe()

  return {
    state,
    grouped: bays.grouped,
    canGroup: bays.supported,
    placeFace: bays.face,
    layout(byPlace) {
      preview.value = null
      bays.layout(byPlace)
      update()
    },
    jump(label) {
      const key = bays.jump(label)
      if (key === undefined) return
      // The headings live in one caption. Resume Tab order inside the chosen shelf.
      returning = true
      try {
        byKey.get(key)?.button.focus({ preventScroll: true })
      } finally {
        returning = false
      }
    },
    locate(key) {
      const entry = byKey.get(key)
      if (!entry || !entry.button.isConnected) return
      // Only focus our inspection control. The original form, checks and search survive.
      inspection = null
      previous = undefined
      preview.value = null
      update()
      entry.source.row.scrollIntoView({ block: 'center', behavior: 'instant' })
      entry.button.focus({ preventScroll: true })
      if (window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
        entry.source.row.animate([{ backgroundColor: 'var(--m-selected)' }, {}], {
          duration: 840,
          easing: 'cubic-bezier(.16, 1, .3, 1)',
        })
      }
    },
    reference(trigger) {
      const row = trigger.closest('tr')
      if (!row || row.closest('table') !== table) return trigger
      return bays.grouped.value ? row : (row.cells[2] ?? trigger)
    },
    detail: detail.container,
    anchor,
    preview,
    endPreview() {
      preview.value = null
    },
    inspect,
    search(value) {
      query = value
      update()
    },
    close(restoreFocus = true) {
      const current = entries.find((entry) => entry.key === state.value.active?.key)
      const saved = previous ?? rememberPosition(current?.button ?? null)
      inspection = null
      previous = undefined
      update()
      if (restoreFocus) restore(saved)
    },
    paint(canvas, key, thumbnail) {
      return paintArt(byKey.get(key)?.source.art, canvas, thumbnail)
    },
    dispose() {
      observer.disconnect()
      if (reviewing) table.removeAttribute('data-meridian-browsing')
      for (const entry of entries) entry.dispose()
      changes.close()
    },
  }
}
