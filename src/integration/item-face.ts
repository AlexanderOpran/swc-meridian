import type { ItemRow } from '../adapters/items'
import { readStatus } from '../features/items/facts'
import { readGauge } from '../features/items/gauge'
import { ownStops, stopOf } from '../features/items/locations'
import type { Stop } from '../features/items/model'
import type { Glyph } from '../ui/glyph'
import { Changes, symbol } from './dom'
import { drawGlyph } from './draw'

/** The facts of one row, written by Meridian into the game's own cells. */
export interface Face {
  /** `plan` is true in the layout by location, where the heading already says what `shared` holds. */
  draw: (source: ItemRow, shared: readonly Stop[], mark: Glyph, plan: boolean) => void
  /** The visible words for one part of the row. Falls back to the name. */
  shown: (part: 'name' | 'notes' | 'location' | 'status') => HTMLElement | null
  /** Lay the game's own lines over the card, because its editors open in them. */
  edit: (open: boolean) => void
  /** Drop the height that `edit` reserved. Call it before the layout changes. */
  release: () => void
  close: () => void
}

type Part = 'type' | 'notes' | 'where' | 'state' | 'facts'

function piece(name: string, ...content: (Node | string)[]) {
  const part = document.createElement('span')
  part.dataset.meridianPart = name
  part.append(...content)
  return part
}

const small = (text: string) => {
  const label = document.createElement('small')
  label.textContent = text
  return label
}

/** The status cell in two parts: what state the item is in, and the other facts beside it. */
function statusOf({ status }: ItemRow): { state: HTMLElement[]; facts: HTMLElement[] } {
  const { alerts, condition, facts, measured } = readStatus({ status })
  return {
    state: [
      ...alerts.map(({ text }) => piece('alert', symbol('warning', 15), text)),
      ...(condition ? [piece('condition', condition.text)] : []),
      ...measured.map((line) => {
        const gauge = readGauge(line, status)
        const bar = document.createElement('i')
        bar.style.setProperty('--m-level', String(gauge?.percent ?? 0) + '%')
        const meter = piece('meter', ...(gauge?.label ? [small(gauge.label), ' '] : []))
        meter.append(gauge?.reading ?? line.text, bar)
        if (gauge?.low) meter.dataset.meridianLow = ''
        return meter
      }),
    ],
    facts: facts.map(({ label, line }) => piece('fact', small(label), ' ' + line.text)),
  }
}

/**
 * The game writes a row as loose text nodes, which CSS can't select. So Meridian writes the facts
 * again as elements and hides the game's lines until an editor in them is needed.
 */
export function createFace(row: HTMLTableRowElement, changes: Changes): Face {
  const identity = row.cells[2]
  /** In the list, notes stand below the name. On a card they follow the state, beside the slot. */
  const cellOf = (part: Part, plan: boolean) =>
    row.cells[{ type: 2, notes: plan ? 4 : 2, where: 3, state: 4, facts: 4 }[part]]
  const hosts = new Map<Part, HTMLElement>()
  for (const part of ['type', 'where', 'state', 'facts', 'notes'] as const) {
    const cell = cellOf(part, false)
    if (!cell) continue
    changes.mark(cell, 'drawn')
    const host = changes.own(document.createElement('span'))
    changes.mark(host, 'face', part)
    cell.append(host)
    hosts.set(part, host)
  }
  /** Input of the last draw, to skip a draw that would change nothing. */
  let drawn = ''
  let marks = new Changes()
  let editing: Changes | undefined
  /** Keeps the grid row as high as it was while the game's lines are positioned over it. */
  let spacer: HTMLElement | undefined

  const lines = new Map<HTMLElement, Changes>()

  /** The game opens an editor by a click on plain text. Make that text a button for the keyboard. */
  function offer() {
    for (const words of identity?.querySelectorAll<HTMLElement>('.textInlineEdit') ?? []) {
      // A field inside a button role would be unreachable, so drop the role while the editor is open.
      if (words.querySelector('input, textarea, select')) {
        lines.get(words)?.close()
        lines.delete(words)
        continue
      }
      if (lines.has(words)) continue
      const line = new Changes()
      lines.set(words, line)
      if (!words.hasAttribute('tabindex')) line.attribute(words, 'tabindex', '0')
      line.supply(words, 'role', 'button')
      words.addEventListener(
        'keydown',
        (event) => {
          if (event.target !== words || (event.key !== 'Enter' && event.key !== ' ')) return
          event.preventDefault()
          words.click()
        },
        { signal: line.abort.signal },
      )
    }
  }

  function edit(open: boolean) {
    editing?.close()
    editing = undefined
    for (const line of lines.values()) line.close()
    lines.clear()
    if (!open || !identity) return
    editing = new Changes()
    // The cell becomes absolute and leaves the grid. The spacer takes its place, so nothing moves.
    const { gridArea, marginBlockStart, marginBlockEnd } = getComputedStyle(identity)
    const height = [marginBlockStart, marginBlockEnd].reduce(
      (sum, space) => sum + (parseFloat(space) || 0),
      identity.getBoundingClientRect().height,
    )
    spacer = editing.own(document.createElement('span'))
    spacer.style.gridArea = gridArea
    spacer.style.width = '0'
    spacer.style.height = `${String(height)}px`
    row.append(spacer)
    editing.mark(row, 'editing')
    offer()
  }

  return {
    draw(source, shared, mark, plan) {
      if (editing) offer()
      const signature = JSON.stringify([
        source.type,
        source.name,
        source.notes,
        source.location,
        source.status,
        shared.map(({ role, name }) => [role, name]),
        mark.tone,
        mark.base,
        plan,
      ])
      const whole = [...hosts.values()].every((host) => host.isConnected)
      if (signature === drawn && whole) return
      drawn = signature
      marks.close()
      marks = new Changes()
      const own = ownStops(source, shared)
      const home = stopOf(source)
      const content: Record<Part, (Node | string)[]> = {
        type: [source.type],
        notes: source.notes.map(({ label, value }) => piece('note', small(label), ' ' + value)),
        where: [
          piece('place', drawGlyph(mark, marks), home?.name || 'Location unavailable'),
          piece(
            'rest',
            ...source.location
              .filter((stop) => stop.name && stop !== home)
              .map((stop) => {
                const part = piece('stop', stop.name)
                if (!own.includes(stop)) part.dataset.meridianShared = ''
                return part
              }),
          ),
        ],
        ...statusOf(source),
      }
      for (const [part, host] of hosts) {
        // The game replaces the contents of a cell when it updates it, and our host goes with them.
        const cell = cellOf(part, plan)
        if (host.parentElement !== cell) cell?.append(host)
        host.replaceChildren(...content[part])
        if (part === 'type')
          host.toggleAttribute(
            'data-meridian-same',
            source.type.toLowerCase() === source.name.toLowerCase(),
          )
      }
    },
    shown(part) {
      const title = identity?.querySelector<HTMLElement>(':scope > strong') ?? null
      const parts: Part[] = {
        name: [],
        notes: ['notes' as const],
        location: ['where' as const],
        status: ['state' as const, 'facts' as const],
      }[part]
      // A card leaves out a place that its heading says, so the part can be there without a box.
      const visible = parts
        .flatMap((name) => hosts.get(name) ?? [])
        .find((host) => host.childElementCount && (host.checkVisibility?.() ?? true))
      return visible ?? title
    },
    edit,
    release: () => spacer?.remove(),
    close() {
      edit(false)
      marks.close()
    },
  }
}
