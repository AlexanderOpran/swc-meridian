import { shallowRef, type ShallowRef } from 'vue'
import { reviewing } from '../build-mode'
import type { GameFrame } from '../adapters/game-shell'
import { readInventoryTools, type InventoryTools } from '../adapters/inventory-tools'
import {
  readFilter,
  readItemTable,
  type ItemInventory,
  type ItemRow,
  type ItemTable,
} from '../adapters/items'
import {
  projectItems,
  searchTerms,
  type Inspection,
  type Item,
  type ItemView,
  type Stop,
} from '../features/items/model'
import { placeOf } from '../features/items/locations'
import { bearings, neighbor } from '../features/items/wayfinding'
import { world } from '../features/items/worlds'
import {
  Changes,
  discardCopies,
  rememberPosition,
  restorePosition,
  type ReturnPoint,
  type Surface,
} from './dom'
import { paintArt } from './paint'
import { gamePopoverOpen, opensAsSheet, previewIntent, type Berth } from './floating'
import { createBays } from './bays'
import { createHighlights } from './highlight'
import { createFace, type Face } from './item-face'
import { createDock, type Edge, type Notice } from './item-dock'

type Preview = { key: number; anchor: HTMLElement }
type Absent = { key: number; name: string; artwork: boolean; held: boolean }

// The same height at which items.css lets the deck scroll away.
const shortWindow = '(height < 560px)'

export interface ItemSurfaces {
  deck: Surface
  detail: Surface
  tray: Surface
  bar: Surface
}

export interface ItemsController {
  state: ShallowRef<ItemView>
  grouped: ShallowRef<boolean>
  canGroup: boolean
  placeFace: (label: string) => number
  layout: (byPlace: boolean) => void
  jump: (label: string) => void
  /** The places in view. The one in use comes first. */
  here: () => string[]
  /** Bring a card into view and put the focus on its check. */
  locate: (key: number) => void
  /** Take one item out of the selection, through the game's own check. */
  drop: (key: number) => boolean
  /** Bring a card into view and pin its reading. */
  visit: (key: number) => void
  /** Light a card from its token in the tray, without moving the page. */
  sight: (key: number | null) => void
  /** The item a player left behind with the last jump. */
  recall: ShallowRef<string | null>
  goBack: () => void
  /** What the game has just changed, so its token can answer together with its card. */
  changed: ShallowRef<readonly number[]>
  /** Checked gear that a filter took off the page. The game says so, and an action includes it. */
  away: ShallowRef<readonly Absent[]>
  stayHere: () => void
  tray: HTMLElement
  notice: ShallowRef<Notice>
  tucked: ShallowRef<boolean>
  unfolded: ShallowRef<boolean>
  edge: ShallowRef<Edge>
  /** Where the columns of the plan end, in window pixels. */
  columns: () => number[]
  cover: (height: number) => void
  openActions: () => void
  /** On a phone the game's own tools wait behind one key. */
  folded: ShallowRef<boolean>
  foldTools: (away: boolean) => void
  /** Press the game's filter key, wherever its row stands now. */
  openFilter: () => void
  /** Where a reading stands beside its card. */
  berth: (trigger: HTMLElement) => { reference: HTMLElement; berth: Berth }
  detail: HTMLElement
  /** The game's own tools for the list. Null keeps the game's bar in view. */
  kit: ShallowRef<InventoryTools | null>
  bar: HTMLElement
  anchor: ShallowRef<HTMLElement | null>
  preview: ShallowRef<Preview | null>
  endPreview: () => void
  /** Keep the inspected card in the part of the window a sheet of this height leaves open. */
  uncover: (height: number) => void
  search: (query: string) => void
  inspect: (inspection: Inspection, opener?: HTMLElement) => void
  close: (restoreFocus?: boolean) => void
  paint: (canvas: HTMLCanvasElement, key: number, thumbnail?: boolean) => () => void
  dispose: () => void
}

type Part = 'name' | 'notes' | 'location' | 'status'

interface Entry {
  key: number
  source: ItemRow
  button: HTMLButtonElement
  /** Write the card again, with only what the heading of its place leaves unsaid. */
  settle: (face: number, shared: readonly Stop[]) => void
  /** The words on the card for one part of the row. */
  shown: (part: Part) => HTMLElement | null
  /** Let go of the height that open lines keep for their card. */
  release: () => void
  /** Mark the tools again after the game changed this row. */
  nameTools: () => void
  /** What the game changed here since the player last looked. */
  news: string[]
  announce: (parts: readonly Part[]) => void
  /** The player has seen it. */
  read: () => void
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
  changes.mark(row, 'item')
  changes.mark(check, 'check')
  const button = changes.own(document.createElement('button'))
  button.type = 'button'
  const label = document.createElement('span')
  label.textContent = 'Inspect'
  button.append(label)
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
  // The game's own word for a tool everyone knows. The plan has no room to repeat it on each card.
  // A button that says something else for a while gets its words back.
  let tools = new Changes()
  function nameTools() {
    tools.close()
    tools = new Changes()
    for (const link of row.cells[5]?.querySelectorAll('a[href*="/travel/directed.php"]') ?? []) {
      tools.mark(link, 'tool', 'course')
      // A mark in Meridian's hand takes the place of the picture that named this link.
      const picture = link.querySelector('img')
      tools.supply(link, 'title', picture?.title || picture?.alt || 'Set Destination')
    }
    for (const tool of row.cells[6]?.querySelectorAll(':scope > button') ?? []) {
      if (tool.textContent?.trim() !== 'Rename') continue
      tools.mark(tool, 'tool', 'rename')
      tools.supply(tool, 'title', 'Rename')
    }
  }
  nameTools()
  const face = createFace(row, changes)
  const pen = drawPen(row, name, changes, face)
  let bulletin = new Changes()
  const { signal } = changes.abort
  const entry: Entry = {
    key,
    source,
    button,
    nameTools,
    news: [],
    announce(parts) {
      entry.read()
      entry.news = [...parts]
      changes.mark(row, 'news')
      for (const part of parts) {
        const words = face.shown(part)
        if (!words || words.hasAttribute('data-meridian-changed')) continue
        bulletin.mark(words, 'changed')
        const note = bulletin.own(document.createElement('span'))
        bulletin.mark(note, 'spoken')
        note.textContent = 'Updated'
        words.after(note)
      }
    },
    shown: face.shown,
    release: face.release,
    read() {
      if (!entry.news.length) return
      entry.news = []
      row.removeAttribute('data-meridian-news')
      bulletin.close()
      bulletin = new Changes()
    },
    settle(place, shared) {
      face.draw(entry.source, shared, world(place))
      if (pen && !pen.isConnected) row.cells[6]?.append(pen)
    },
    dispose() {
      removeIntent.forEach((remove) => remove())
      tools.close()
      face.close()
      bulletin.close()
      row.removeAttribute('data-meridian-news')
      row.removeAttribute('data-meridian-match')
      row.removeAttribute('data-meridian-inspecting')
      row.removeAttribute('data-meridian-sighted')
      changes.close()
    },
  }
  // A look at the card is enough. The mark goes once the player moves on.
  for (const event of ['pointerleave', 'focusout'])
    row.addEventListener(event, () => entry.read(), { signal })
  return entry
}

/** One key for the four things the game lets a player write on an item, each in its own editor. */
function drawPen(row: HTMLTableRowElement, name: string, changes: Changes, face: Face) {
  const identity = row.cells[2]
  if (!identity?.querySelector(':scope > .textInlineEdit')) return
  const pen = changes.own(document.createElement('button'))
  pen.type = 'button'
  pen.title = 'Edit'
  pen.setAttribute('aria-label', `Edit ${name}`)
  pen.setAttribute('aria-expanded', 'false')
  changes.mark(pen, 'tool', 'edit')
  const { signal } = changes.abort
  const open = (shown: boolean) => {
    if (pen.ariaExpanded === String(shown)) return
    pen.ariaExpanded = String(shown)
    face.edit(shown)
  }
  pen.addEventListener(
    'click',
    (event) => {
      event.stopPropagation()
      const shown = pen.ariaExpanded !== 'true'
      open(shown)
      // A key press goes on to the first line. A pointer is already near the one it wants.
      if (shown && !event.detail)
        identity.querySelector<HTMLElement>('.textInlineEdit')?.focus({ preventScroll: true })
    },
    { signal },
  )
  row.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || pen.ariaExpanded !== 'true') return
      // An open editor of the game answers its own Escape first.
      if (event.target instanceof Element && event.target.matches('input, textarea, select')) return
      event.stopPropagation()
      open(false)
      pen.focus({ preventScroll: true })
    },
    { signal },
  )
  document.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!(target instanceof Node) || row.contains(target)) return
      if (!identity.querySelector('input, textarea, select')) open(false)
    },
    { capture: true, signal },
  )
  row.cells[6]?.append(pen)
  return pen
}

function toItem({ key, source }: Entry): Item {
  const { name, type, notes, status, location, art, check } = source
  return { key, name, type, notes, status, location, selected: check.checked, artwork: !!art }
}

const spoken = (lines: ItemRow['status']) => lines.map(({ text }) => text).join('\n')

function changedParts(before: ItemRow, now: ItemRow): Part[] {
  const parts: Part[] = []
  if (before.name !== now.name) parts.push('name')
  if (JSON.stringify(before.notes) !== JSON.stringify(now.notes)) parts.push('notes')
  if (JSON.stringify(before.location) !== JSON.stringify(now.location)) parts.push('location')
  if (spoken(before.status) !== spoken(now.status)) parts.push('status')
  return parts
}

/** Highlight matches in place. Native bulk actions must keep their original set of rows. */
export function enhanceItems(
  binding: ItemInventory,
  { deck: surface, detail, tray, bar }: ItemSurfaces,
  rescan: () => void,
  frame: GameFrame | null,
  preferred: { byPlace: boolean; keep: (byPlace: boolean) => void },
): ItemsController {
  const { root, form, table, header } = binding
  const changes = new Changes()
  const { signal } = changes.abort
  const state = shallowRef(projectItems([], { query: '', inspection: null }))
  const preview = shallowRef<Preview | null>(null)
  const anchor = shallowRef<HTMLElement | null>(null)
  const recall = shallowRef<string | null>(null)
  const changed = shallowRef<readonly number[]>([])
  let trail: { point: ReturnPoint; name: string; key: number }[] = []
  let latest: Element | null = null
  /** Where the page stood when the player last used a card. */
  let berthed: ReturnPoint | null = null
  let returning = false
  const dock = createDock(form, tray, changes, scheduleSelection)
  let entries: Entry[] = []
  const byKey = new Map<number, Entry>()
  const bays = createBays(table, changes, preferred.byPlace)
  let byLocation: Entry[] = []
  let concealed: HTMLInputElement[] = []
  const hiddenCount = () => concealed.reduce((count, check) => count + Number(check.checked), 0)
  let query = ''
  /** A place chosen in the plain list. */
  let spot: string | null = null
  let filter = ''
  const folded = shallowRef(true)
  const foldTools = (put: boolean) => {
    folded.value = put
    root.toggleAttribute('data-meridian-folded', put)
  }
  foldTools(true)
  let empty: { note: HTMLElement; marks: Changes } | undefined
  let picked: number[] = []
  const found = createHighlights('meridian-found')
  let painted = ''
  let lastNews = 0
  let inspection: Inspection | null = null
  let revision = 0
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
        event.shiftKey
      )
        return
      const direction = bearings.find((key) => key === event.key)
      if (!direction) return
      // From check to check, or from reading to reading. The hand stays on the same control.
      const onCheck = entries.some(({ source }) => source.check === event.target)
      if (!onCheck && !entries.some(({ button }) => button === event.target)) return
      event.preventDefault()
      event.stopPropagation()
      // Sample layout only when the player moves. No resize cache or pointer polling.
      const visible = entries.map(({ button, source }) => ({
        button: onCheck ? source.check : button,
        box: source.row.getBoundingClientRect(),
      }))
      const origin = visible.find(({ button }) => button === event.target)
      if (!origin) return
      const next = neighbor(origin, visible, direction)
      if (!next) return
      bringIntoView(next.button.closest('tr'))
      next.button.focus()
    },
    { signal },
  )
  /** An editor of the game that the keyboard has just answered. */
  let answered: { row: HTMLTableRowElement; words: HTMLElement } | null = null
  table.addEventListener(
    'keydown',
    ({ target, key, isComposing }) => {
      if (isComposing || (key !== 'Enter' && key !== 'Escape') || !(target instanceof Element))
        return
      const words = target.closest<HTMLElement>('.textInlineEdit')
      const row = words?.closest('tr')
      if (words && row && target !== words) answered = { row, words }
    },
    { capture: true, signal },
  )
  /** The game takes its field away with the focus in it. Go on from the line it belonged to. */
  function resume() {
    if (!answered || answered.words.querySelector('input, textarea, select')) return
    const { row, words } = answered
    answered = null
    if (document.activeElement !== document.body) return
    const out = words.isConnected && row.hasAttribute('data-meridian-editing')
    const key = out ? words : row.querySelector<HTMLElement>('[data-meridian-tool="edit"]')
    key?.focus({ preventScroll: true })
  }
  table.addEventListener(
    'focusin',
    (event) => {
      if (!(event.target instanceof HTMLElement)) return
      latest = event.target
      berthed = rememberPosition(event.target)
    },
    { signal },
  )

  /** The part of the window between the header, a place heading and the dock. */
  function clearing() {
    const header = surface.host.getBoundingClientRect().bottom
    return {
      // A jump leaves 4px under the heading. That card still counts as completely in view.
      top: Math.max(0, header) + (bays.grouped.value ? 50 : 0) + 2,
      bottom: innerHeight - Number(document.documentElement.dataset.meridianDock ?? 0) - 6,
    }
  }

  function inView(row: Element) {
    const box = row.getBoundingClientRect()
    const { top, bottom } = clearing()
    return box.height > 0 && box.top >= top && box.bottom <= bottom
  }

  /** Enough of a card shows to say that the player is there. */
  function showing(row: Element) {
    const box = row.getBoundingClientRect()
    const { top, bottom } = clearing()
    return box.bottom > top + 12 && box.top < bottom - 12
  }

  function bringIntoView(row: Element | null | undefined) {
    if (row && !inView(row)) row.scrollIntoView({ block: 'center', behavior: 'instant' })
  }

  const animated = () =>
    window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false

  /** Light settles back to the surface. Nothing changes size or place. */
  function light(element: Element | null | undefined, duration: number) {
    if (animated())
      element?.animate?.([{ backgroundColor: 'var(--m-glow)' }, {}], {
        duration,
        easing: 'ease-out',
      })
  }

  /**
   * The game can change a line at any time. Light that line once, and leave a mark until
   * the player has looked at the card. A later change replaces the marks of an earlier one.
   */
  function publish(news: ReadonlyMap<Entry, readonly Part[]>) {
    if (!news.size) return
    const now = performance.now()
    if (now - lastNews > 1000) for (const entry of entries) if (!news.has(entry)) entry.read()
    lastNews = now
    let delay = 0
    for (const [entry, parts] of news) {
      entry.announce(parts)
      for (const words of new Set(parts.map((part) => entry.shown(part)))) register(words, delay)
      delay = Math.min(delay + 50, 200)
    }
    changed.value = [...news.keys()].map(({ key }) => key)
  }

  /** The line that changed fills with light from its start, holds it and lets it go. */
  function register(words: HTMLElement | null, delay: number) {
    if (!words?.animate || !animated()) return
    const wide = words.getBoundingClientRect().width
    const lit = (reach: number, share: number) =>
      `inset ${reach}px 0 0 0 color-mix(in srgb, var(--m-accent) ${share}%, transparent)`
    words.animate(
      [
        { boxShadow: lit(0, 46) },
        { boxShadow: lit(wide, 46), offset: 0.2 },
        { boxShadow: lit(wide, 46), offset: 0.42 },
        { boxShadow: lit(wide, 0) },
      ],
      { duration: 900, delay, easing: 'ease-out' },
    )
  }

  /** A check that a hand has just made answers on the card itself. A bulk action stays quiet. */
  const chosen = new Map<Element, Changes>()
  function choose(event: Event) {
    const entry = entries.find(({ source }) => source.check === event.target)
    if (!entry?.source.check.checked || !animated()) return
    const { row } = entry.source
    chosen.get(row)?.close()
    const mark = new Changes()
    chosen.set(row, mark)
    mark.mark(row, 'chosen')
    for (const end of ['animationend', 'animationcancel'])
      row.addEventListener(
        end,
        (ended) => {
          if (ended.target === row) mark.close()
        },
        { signal: mark.abort.signal },
      )
  }
  form.addEventListener('change', choose, { signal })
  signal.addEventListener('abort', () => chosen.forEach((mark) => mark.close()), { once: true })

  /** The bearing shows where a jump ended. It fades in place, so it needs no motion. */
  function arrive({ source }: Entry, hold = 1600) {
    light(source.row, hold / 2)
    if (source.row.hasAttribute('data-meridian-inspecting')) return
    source.row.parentElement?.animate?.(
      { opacity: [1, 1, 0] },
      { duration: hold, easing: 'ease-in', pseudoElement: '::after' },
    )
  }

  /** Travel somewhere on this page and keep the way back, if the page moved at all. */
  function travel(go: () => void) {
    const used = entries.find(({ source }) => source.row.contains(latest))
    // A short window keeps no deck in view. The way up to it is not where the player was.
    const detour =
      used && berthed && !showing(used.source.row) && window.matchMedia?.(shortWindow).matches
    const home =
      detour || (used && showing(used.source.row))
        ? used
        : entries.find(({ source }) => inView(source.row))
    const opener =
      latest instanceof HTMLElement && home?.source.row.contains(latest) ? latest : null
    const point = detour && berthed ? berthed : rememberPosition(opener ?? home?.button ?? null)
    go()
    if (Math.abs(window.scrollY - point.top) < 24 || !home) return
    trail = [...trail.slice(-7), { point, name: home.source.name, key: home.key }]
    remember()
  }

  /** The way back floats over the page on a small window. The last row makes room for it. */
  function remember() {
    recall.value = trail.at(-1)?.name ?? null
    root.toggleAttribute('data-meridian-recall', trail.length > 0)
  }

  function forget() {
    trail = []
    remember()
  }

  function intent(key: number, trigger: HTMLElement) {
    return previewIntent(
      trigger,
      () => {
        if (returning || inspection?.kind === 'item' || !byKey.has(key)) return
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
  const kit = shallowRef<InventoryTools | null>(null)
  form.prepend(changes.own(bar.host))
  let kitted = new Changes()
  function readKit() {
    kitted.close()
    kitted = new Changes()
    kit.value = readInventoryTools(form)
    bar.host.hidden = !kit.value
    if (kit.value) kitted.mark(form, 'kit')
  }
  readKit()
  const kitWatch = new MutationObserver(readKit)
  for (const part of form.querySelectorAll(':scope > :is(.inventory_header, .inventory_select)'))
    kitWatch.observe(part, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
  signal.addEventListener(
    'abort',
    () => {
      kitWatch.disconnect()
      kitted.close()
    },
    { once: true },
  )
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
      surface.container.querySelector<HTMLElement>('.warning-steps :focus') ??
      dock.tray.querySelector<HTMLElement>('.item-inspection :focus')
    )
  }

  /** The list stays usable behind a comparison. Only the focus has to find its way back. */
  function leaveComparison(saved: ReturnPoint | undefined) {
    const opener = saved?.opener
    const back =
      opener?.isConnected && !opener.matches(':disabled')
        ? opener
        : (entries.find(({ source }) => inView(source.row)) ?? entries[0])?.button
    returning = true
    back?.focus({ preventScroll: true })
    returning = false
  }

  const carried = new Map<number, ItemRow>()
  const away = shallowRef<readonly Absent[]>([])
  let lit: number | null = null
  function sight(key: number | null) {
    lit = key
    for (const entry of entries)
      entry.source.row.toggleAttribute('data-meridian-sighted', entry.key === key)
  }

  function update() {
    // A token that leaves under a resting pointer never says goodbye to its card.
    if (lit !== null && !byKey.get(lit)?.source.check.checked) sight(null)
    const ordered = bays.grouped.value ? byLocation : entries
    const checked = ordered.filter(({ source }) => source.check.checked).map(({ key }) => key)
    // A filter can hide a checked row for a while. It keeps its turn until the player clears it.
    const cleared = new Set(
      ordered.filter(({ source }) => !source.check.checked).map(({ key }) => key),
    )
    picked = [
      ...picked.filter((key) => !cleared.has(key)),
      ...checked.filter((key) => !picked.includes(key)),
    ]
    for (const { key, source } of ordered) if (source.check.checked) carried.set(key, source)
    const absent = dock.notice.value.text || hiddenCount() ? picked : []
    away.value = absent.flatMap((key) => {
      const source = byKey.has(key) ? undefined : carried.get(key)
      // Only the game's own notice can vouch for a row that has left the page.
      const counts = dock.notice.value.text || (source?.check.isConnected && source.check.checked)
      if (!source || !counts) return []
      const { check, name, art } = source
      // A row that the page still holds keeps its check, so it has the same way out.
      const held = check.isConnected && check.checked && !check.disabled
      return [{ key, name, artwork: !!art, held }]
    })
    const wasComparing = inspection?.kind === 'comparison'
    const view = projectItems(ordered.map(toItem), {
      query,
      inspection,
      hiddenChecks: hiddenCount(),
      picked,
      spot,
      filter,
    })
    // A native editor may own the focus when an update removes the inspected row.
    const dismissed = inspection && !view.comparing && !view.active
    const returnFocus = dismissed && focusedInspection()
    const matches = new Set(view.matches.map((item) => item.key))
    const searching = query.trim().length > 0 || view.spot !== null
    table.toggleAttribute('data-meridian-searching', searching)
    bays.tally(searching ? view.matches : null)
    paintMatches(view)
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
    if (!inspection || dismissed) release()
    state.value = view
    explainEmpty()
    dock.show(view.selected.length + view.hiddenChecks)
    if (dismissed) {
      const saved = previous
      inspection = null
      previous = undefined
      if (returnFocus) {
        if (wasComparing) queueMicrotask(() => leaveComparison(saved))
        else restore(saved)
      }
    }
  }

  /** Mark the words that match. Checks and readings leave the marks as they are. */
  function paintMatches({ matches, spot: place }: ItemView) {
    if (!found) return
    const key = JSON.stringify([query, place, matches.map((item) => item.key), revision])
    if (key === painted) return
    painted = key
    const rows = matches.flatMap((item) => byKey.get(item.key)?.source.row ?? [])
    if (query.trim()) found.show(rows, searchTerms(query))
    else if (place) {
      found.show(
        rows.flatMap((row) => row.cells[3] ?? []),
        [place.toLowerCase()],
      )
    } else found.show([], [])
  }

  function inspect(next: Inspection, opener?: HTMLElement) {
    preview.value = null
    const stepping = !!inspection && !opener
    if (!stepping) previous = rememberPosition(opener ?? null)
    const card = next.kind === 'item' ? byKey.get(next.key) : undefined
    // A reading always stands beside the card it describes.
    anchor.value = card?.button ?? null
    inspection = next
    if (card && surface.container.contains(stepping ? deckFocus() : (opener ?? null))) hold()
    if (card && opener !== card.button) bringIntoView(card.source.row)
    update()
    queueMicrotask(() => {
      if (signal.aborted || !inspection) return
      const panel = next.kind === 'item' ? detail.container : dock.tray
      const back = panel.querySelector<HTMLButtonElement>('.return-to-list')
      const root = panel.getRootNode()
      const focused = root instanceof ShadowRoot ? root.activeElement : null
      if (focused?.matches('.item-inspection button:enabled')) return
      // The search field and the warning steps keep the focus, so the next step is one key away.
      if (card && surface.container.contains(stepping ? deckFocus() : (opener ?? null))) {
        if (!opensAsSheet()) return
      }
      const step = stepping
        ? panel.querySelector<HTMLButtonElement>('.step-controls button:enabled')
        : null
      ;(step ?? back)?.focus({ preventScroll: true })
    })
  }

  /** A page that scrolls to the next card must not carry the pressed button away. */
  function hold() {
    if (opensAsSheet() || surface.host.dataset.meridianHeld) return
    const { top } = surface.host.getBoundingClientRect()
    // The gear and its reading need the height of a short window. The deck goes up at once there.
    const place = Math.max(0, Math.min(top, window.innerHeight - 560))
    for (const part of [surface.host, root]) part.dataset.meridianHeld = String(place)
    if (top > place) window.scrollBy({ top: top - place, behavior: 'instant' })
  }

  function release() {
    delete surface.host.dataset.meridianHeld
    delete root.dataset.meridianHeld
  }

  function deckFocus() {
    const root = surface.container.getRootNode()
    return root instanceof ShadowRoot ? root.activeElement : null
  }

  function reconcile({ rows, concealed: hidden }: ItemTable) {
    concealed = hidden
    revision++
    // A value that is only chosen has not narrowed anything yet. The rows say when it has.
    const known = new Set(entries.map(({ source }) => source.row))
    if (revision === 1 || rows.length !== known.size || rows.some(({ row }) => !known.has(row)))
      markFilter()
    const news = new Map<Entry, readonly Part[]>()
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
        const parts = current.source === row ? [] : changedParts(current.source, row)
        if (current.source !== row) current.nameTools()
        current.source = row
        if (parts.length) news.set(current, parts)
        return current
      }
      const parts = current?.key === row.key ? changedParts(current.source, row) : []
      current?.dispose()
      const entry = decorate(row, row.key, inspect, intent)
      if (parts.length) news.set(entry, parts)
      return entry
    })
    for (const removed of remaining.values()) removed.dispose()
    publish(news)
    byKey.clear()
    for (const entry of entries) {
      byKey.set(entry.key, entry)
      const { source } = entry
      const description = [
        entry.news.length ? 'Updated' : '',
        source.type,
        ...source.location.flatMap(({ name }) => name || []),
        ...source.status.map((line) => (line.warning ? 'Warning. ' : '') + line.text),
        ...source.notes.map(({ label, value }) => label + ' ' + value),
      ]
        .filter(Boolean)
        .join('. ')
      if (entry.button.ariaDescription !== description) entry.button.ariaDescription = description
    }
    organize()
    update()
  }

  function organize() {
    const items = entries.map(toItem)
    const keys = bays.organize(items, (key) => byKey.get(key)?.source.row)
    for (const item of items) {
      const place = placeOf(item)
      byKey.get(item.key)?.settle(bays.face(place), bays.settingOf(place))
    }
    byLocation = keys.flatMap((key) => {
      const entry = byKey.get(key)
      return entry ? [entry] : []
    })
  }

  /** The game says that nothing is here. Meridian adds why, and the tools for a choice step out. */
  function explainEmpty() {
    const bare = !entries.length && !hiddenCount() && !dock.notice.value.text && !away.value.length
    const words = table.nextElementSibling
    if (!bare || !(words instanceof HTMLParagraphElement)) {
      empty?.marks.close()
      empty = undefined
      return
    }
    if (empty?.note.previousElementSibling !== words) {
      empty?.marks.close()
      const marks = new Changes()
      const note = marks.own(document.createElement('p'))
      marks.mark(note, 'empty')
      words.after(note)
      empty = { note, marks }
    }
    const reason = filter
      ? `The filter “${filter}” hides everything on this page.`
      : 'Gear that you own shows up here with its place and condition.'
    if (empty.note.textContent !== reason) empty.note.textContent = reason
  }

  /** Read the filter together with the rows it narrowed. Its key stays lit while it is on. */
  function markFilter() {
    const next = readFilter(root)
    if (next === filter) return
    filter = next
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
        // The place headings are ours. Counting matches there says nothing about the gear.
        !bays.caption?.contains(record.target) &&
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
    resume()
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
  for (const event of ['change', 'click']) {
    form.addEventListener(event, scheduleSelection, { signal })
  }
  // The browser puts the first values back only after every listener has run.
  form.addEventListener('reset', () => setTimeout(scheduleSelection), { signal })
  // So does a page that comes back with its old checks, without any event on the form.
  for (const event of ['load', 'pageshow'])
    window.addEventListener(event, () => setTimeout(scheduleSelection), { signal })

  /** Move the page and the focus to a card. The game's form, checks and search survive. */
  function go(entry: Entry, target: HTMLElement) {
    if (inspection?.kind === 'item') {
      inspection = null
      previous = undefined
    }
    preview.value = null
    update()
    travel(() => {
      bringIntoView(entry.source.row)
      focusQuietly(target)
    })
  }

  /** Focus that Meridian moves never opens a preview. */
  function focusQuietly(target: HTMLElement) {
    returning = true
    try {
      target.focus({ preventScroll: true })
    } finally {
      returning = false
    }
  }

  function locate(key: number) {
    const entry = byKey.get(key)
    if (!entry?.button.isConnected) return
    const { check } = entry.source
    go(entry, check.disabled ? entry.button : check)
    arrive(entry)
  }

  function drop(key: number) {
    const check = (byKey.get(key)?.source ?? carried.get(key))?.check
    if (!check?.isConnected || !check.checked || check.disabled) return false
    check.click()
    // The dock leaves with its last token. The keyboard goes back to the item's own check.
    if (!hiddenCount() && !entries.some(({ source }) => source.check.checked))
      check.focus({ preventScroll: true })
    return !check.checked
  }

  function visit(key: number) {
    const entry = byKey.get(key)
    if (!entry?.button.isConnected) return
    go(entry, entry.button)
    inspect({ kind: 'item', key }, entry.button)
  }

  /** The list keeps the game's order, so gear from one place is spread out. Pick it out instead. */
  function pickOut(label: string) {
    spot = label
    query = ''
    update()
    const gear = state.value.matches.flatMap(({ key }) => byKey.get(key) ?? [])
    const target = gear.find(({ source }) => inView(source.row)) ?? gear[0]
    if (!target) return
    go(target, target.button)
    for (const { source } of gear) light(source.row, 900)
  }

  function goBack() {
    const last = trail.at(-1)
    if (!last) return
    trail = trail.slice(0, -1)
    remember()
    const { opener } = last.point
    returning = true
    try {
      restorePosition(
        last.point,
        opener?.isConnected && opener.getClientRects().length
          ? opener
          : (entries.find(({ source }) => inView(source.row))?.button ?? null),
      )
      // The page can have another height by now. The way back still ends at the item it names.
      const home = byKey.get(last.key)
      if (home && !showing(home.source.row)) {
        bringIntoView(home.source.row)
        focusQuietly(home.button)
      }
      // The player knows this place. A short mark is enough.
      if (home) arrive(home, 900)
      stand()
    } finally {
      returning = false
    }
  }

  function close(restoreFocus = true) {
    if (inspection?.kind === 'comparison') {
      const saved = previous
      inspection = null
      previous = undefined
      update()
      if (restoreFocus) leaveComparison(saved)
      return
    }
    const current = entries.find((entry) => entry.key === state.value.active?.key)
    const saved = previous ?? rememberPosition(current?.button ?? null)
    inspection = null
    previous = undefined
    update()
    if (restoreFocus) restore(saved)
    stand()
  }

  /** Focus can arrive before the page is back in its place. Remember the place it settled in. */
  function stand() {
    const used = document.activeElement
    if (used instanceof HTMLElement && table.contains(used)) berthed = rememberPosition(used)
  }

  // Escape backs out one step at a time: a reading, then a comparison, then the last jump.
  // A native editor or dialog keeps its own Escape, and so does the search field.
  const editors =
    'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"]), textarea, ' +
    'select, [contenteditable], [role="textbox"], [role="combobox"], dialog, [role="dialog"]'
  function occupied(event: KeyboardEvent) {
    if (gamePopoverOpen()) return true
    for (const target of event.composedPath()) {
      if (!(target instanceof Element)) continue
      if (target.matches('.comparing')) return false
      if (target.matches(editors)) return true
    }
    return false
  }
  let stepBack = false
  document.addEventListener(
    'keydown',
    (event) => {
      stepBack = event.key === 'Escape' && !preview.value && inspection?.kind !== 'item'
    },
    { capture: true, signal },
  )
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !stepBack || event.defaultPrevented || event.isComposing) return
      if ((!inspection && !trail.length) || occupied(event)) return
      event.preventDefault()
      if (inspection) close()
      else goBack()
    },
    { signal },
  )
  reconcile(binding)
  observe()

  return {
    state,
    grouped: bays.grouped,
    canGroup: bays.supported,
    placeFace: bays.face,
    layout(byPlace) {
      preview.value = null
      spot = null
      forget()
      // The other layout puts the same item somewhere else. Take the view along with it.
      const used = entries.find(({ source }) => source.row.contains(latest) && inView(source.row))
      const top = used ?? entries.find(({ source }) => window.scrollY > 0 && inView(source.row))
      for (const entry of entries) entry.release()
      bays.layout(byPlace)
      preferred.keep(byPlace)
      organize()
      update()
      if (top && !inView(top.source.row)) {
        bringIntoView(top.source.row)
        if (used) arrive(used, 900)
      }
    },
    here() {
      const seen = (bays.grouped.value ? byLocation : entries).filter(({ source }) =>
        showing(source.row),
      )
      // The last used card says where the player is, as long as some of it shows.
      const home = seen.find(({ source }) => source.row.contains(latest))
      return [...new Set([...(home ? [home] : []), ...seen].map((entry) => placeOf(toItem(entry))))]
    },
    jump(label) {
      if (!bays.grouped.value) {
        pickOut(label)
        return
      }
      travel(() => {
        const key = bays.jump(label)
        const first = key === undefined ? undefined : byKey.get(key)
        if (!first) return
        const gear = byLocation.filter((entry) => placeOf(toItem(entry)) === label)
        // A sticky heading reports the place where it is stuck. Its first card does not move.
        if (!gear.every(({ source }) => inView(source.row)))
          first.source.row.scrollIntoView({ block: 'start', behavior: 'instant' })
        // The headings live in one caption. Resume Tab order inside the chosen shelf.
        focusQuietly(first.button)
      })
    },
    locate,
    drop,
    visit,
    sight,
    recall,
    changed,
    goBack,
    away,
    stayHere: forget,
    tray: dock.tray,
    notice: dock.notice,
    tucked: dock.tucked,
    unfolded: dock.unfolded,
    edge: dock.edge,
    columns() {
      if (!bays.grouped.value) return []
      const heads = table.querySelectorAll<HTMLElement>('h2[data-meridian-bay]')
      const ends = Array.from(heads, (head) => Math.round(head.getBoundingClientRect().right))
      return [...new Set(ends)].toSorted((a, b) => a - b)
    },
    cover(height) {
      dock.cover(height)
    },
    openActions() {
      dock.openActions()
    },
    folded,
    foldTools,
    openFilter() {
      foldTools(false)
      kit.value?.panels.find(({ label }) => label === 'Filter')?.press()
    },
    berth(trigger) {
      const row = trigger.closest('tr')
      if (row?.closest('table') !== table || !row) return { reference: trigger, berth: {} }
      const berth: Berth = {
        align: 'start',
        within: root,
        below: () => surface.host.getBoundingClientRect().bottom,
      }
      // On the plan a reading takes the width and the place of the card next door.
      // It also covers that card's heading. Under it, the item would seem to be in that place.
      if (bays.grouped.value) {
        const heading = table.querySelector<HTMLElement>('h2[data-meridian-bay]')?.offsetHeight
        const lift = heading ? heading + 2 : 0
        return { reference: row, berth: { ...berth, width: [300, 360], gap: 12, lift } }
      }
      // In the list it opens under its own row and leaves the other names in view.
      // In the wide list the cell hands its place in the grid to its words.
      const under = row.cells[3]?.querySelector('[data-meridian-face]') ?? row.cells[3]
      return {
        reference: row,
        berth: { ...berth, width: [360, 380], ...(under ? { under } : {}) },
      }
    },
    detail: detail.container,
    kit,
    bar: bar.container,
    anchor,
    preview,
    uncover(height) {
      const row = byKey.get(state.value.active?.key ?? -1)?.source.row
      if (!row) return
      const { top } = clearing()
      const bottom = innerHeight - height - 8
      const box = row.getBoundingClientRect()
      const above = box.top - top
      const below = box.bottom - bottom
      // A card taller than the open part of the window shows its name and its slot.
      if (above < 0 || below > 0)
        window.scrollBy({ top: above < 0 ? above : Math.min(above, below), behavior: 'instant' })
    },
    endPreview() {
      preview.value = null
    },
    inspect,
    search(value) {
      query = value
      spot = null
      update()
    },
    close,
    paint(canvas, key, thumbnail) {
      return paintArt((byKey.get(key)?.source ?? carried.get(key))?.art, canvas, thumbnail)
    },
    dispose() {
      observer.disconnect()
      if (reviewing) table.removeAttribute('data-meridian-browsing')
      table.removeAttribute('data-meridian-searching')
      root.removeAttribute('data-meridian-recall')
      root.removeAttribute('data-meridian-folded')
      empty?.marks.close()
      release()
      found?.dispose()
      for (const entry of entries) entry.dispose()
      changes.close()
    },
  }
}
