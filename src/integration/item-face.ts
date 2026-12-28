import type { ItemRow } from '../adapters/items'
import { readStatus } from '../features/items/facts'
import { readGauge } from '../features/items/gauge'
import { ownStops, stopOf } from '../features/items/locations'
import type { Stop } from '../features/items/model'
import type { Glyph } from '../ui/glyph'
import { Changes, symbol } from './dom'
import { drawGlyph } from './draw'

/** What a card says. The game's row stays below it, and every control in the row stays the game's. */
export interface Face {
  draw: (source: ItemRow, shared: readonly Stop[], mark: Glyph) => void
  /** The words that a player sees for a part of the row. */
  shown: (part: 'name' | 'notes' | 'location' | 'status') => HTMLElement | null
  /** Show the game's own lines over the card, where its editors open. */
  edit: (open: boolean) => void
  /** Another layout gives the card another height. */
  release: () => void
  close: () => void
}

type Part = 'type' | 'notes' | 'where' | 'state'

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

function stateOf({ status }: ItemRow): HTMLElement[] {
  const { alerts, condition, facts, measured } = readStatus({ status })
  return [
    ...alerts.map(({ text }) => piece('alert', symbol('warning', 15), text)),
    ...(condition ? [piece('condition', condition.text)] : []),
    ...facts.map(({ label, line }) => piece('fact', small(label), ' ' + line.text)),
    ...measured.map((line) => {
      const gauge = readGauge(line, status)
      const bar = document.createElement('i')
      bar.style.setProperty('--m-level', String(gauge?.percent ?? 0) + '%')
      const meter = piece('meter', ...(gauge?.label ? [small(gauge.label), ' '] : []))
      meter.append(gauge?.reading ?? line.text, bar)
      if (gauge?.low) meter.dataset.meridianLow = ''
      return meter
    }),
  ]
}

/**
 * The game writes a row as loose lines of text. No style can reach into those, so Meridian writes
 * the facts again in its own order and keeps the game's lines out of sight until they are needed.
 */
export function createFace(row: HTMLTableRowElement, changes: Changes): Face {
  const [, , identity, place, status] = row.cells
  const hosts = new Map<Part, HTMLElement>()
  for (const [part, cell] of [
    ['type', identity],
    ['notes', identity],
    ['where', place],
    ['state', status],
  ] as const) {
    if (!cell) continue
    changes.mark(cell, 'drawn')
    const host = changes.own(document.createElement('span'))
    changes.mark(host, 'face', part)
    cell.append(host)
    hosts.set(part, host)
  }
  let drawn = ''
  let marks = new Changes()
  let editing: Changes | undefined
  let room: HTMLElement | undefined

  const lines = new Map<HTMLElement, Changes>()

  /** The game opens an editor with a press on its words. The keyboard gets the same single press. */
  function offer() {
    for (const words of identity?.querySelectorAll<HTMLElement>('.textInlineEdit') ?? []) {
      // A line stops being a button while its editor is open, and is one again afterwards.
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
    // The lines lie over the card and leave its grid. An empty piece of the same height keeps their
    // place in it, so neither the card nor anything below it moves.
    const { gridArea, marginBlockStart, marginBlockEnd } = getComputedStyle(identity)
    const height = [marginBlockStart, marginBlockEnd].reduce(
      (sum, space) => sum + (parseFloat(space) || 0),
      identity.getBoundingClientRect().height,
    )
    room = editing.own(document.createElement('span'))
    room.style.gridArea = gridArea
    room.style.width = '0'
    room.style.height = `${String(height)}px`
    row.append(room)
    editing.mark(row, 'editing')
    offer()
  }

  return {
    draw(source, shared, mark) {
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
                // The heading of a place has said this once for all of its gear.
                if (!own.includes(stop)) part.dataset.meridianShared = ''
                return part
              }),
          ),
        ],
        state: stateOf(source),
      }
      for (const [part, host] of hosts) {
        // The game can write a cell again with other words, and take ours with it.
        if (!host.isConnected)
          row.cells[{ type: 2, notes: 2, where: 3, state: 4 }[part]]?.append(host)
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
      if (part === 'name') return title
      const host = hosts.get(
        ({ notes: 'notes', location: 'where', status: 'state' } as const)[part],
      )
      // A heading can already say the place, and then the card leaves it out. The name stands in.
      return host?.childElementCount && (host.checkVisibility?.() ?? true) ? host : title
    },
    edit,
    release: () => room?.remove(),
    close() {
      edit(false)
      marks.close()
    },
  }
}
