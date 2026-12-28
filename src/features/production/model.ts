import type { Control, Notice } from '../../adapters/controls'
import type { Reading } from '../../integration/screens'

export type Flow = 'running' | 'paused' | 'halted' | 'aborting' | 'idle'

export interface Store {
  readonly name: string
  /** Null when a project asks for something that the page doesn't list. */
  readonly held: number | null
  readonly unit: string
}

export interface Need {
  readonly name: string
  readonly amount: number
  readonly unit?: string
}

export interface Field {
  readonly label: string
  readonly kind: 'number' | 'choice'
  /** Read from the original each time. Typing there changes no markup that could be observed. */
  readonly value: string
  readonly least: number | null
  readonly most: number | null
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly enabled: boolean
  /** Why the browser would hold this value back. */
  readonly problem: string
  readonly write: (value: string) => void
}

/** The page's own form, either for a new project or for one that changes. */
export interface ProjectForm {
  readonly fields: readonly Field[]
  readonly takes: string
  readonly needs: readonly Need[]
  readonly save: Control
  readonly cancel: Control | null
}

export interface Project {
  readonly key: number
  readonly name: string
  readonly quantity: string
  readonly workers: string
  /** Percent done, only when the page states it. */
  readonly share: number | null
  readonly due: string
  readonly remaining: string
  readonly takes: string
  /** What it still has to take. A project that has begun lists nothing. */
  readonly needs: readonly Need[]
  readonly paint: (canvas: HTMLCanvasElement) => () => void
  readonly earlier: Control | null
  readonly later: Control | null
  readonly edit: Control | null
  readonly remove: Control | null
  readonly form: ProjectForm | null
}

export interface Abort {
  readonly control: Control
  readonly question: { readonly text: string; readonly yes: Control; readonly no: Control } | null
}

export interface ProductionModel extends Reading {
  readonly flow: Flow
  readonly status: string
  readonly reason: Notice | null
  /** Pause or resume, whichever the page offers. */
  readonly turn: Control | null
  readonly abort: Abort | null
  readonly front: Project | null
  readonly queue: readonly Project[]
  readonly count: string
  readonly crew: string
  readonly stores: readonly Store[]
  readonly add: ProjectForm | null
  /** Why nothing can be added. */
  readonly full: string
  readonly materials: { readonly label: string; readonly href: string } | null
}

/** What one project takes out of one store. */
export interface Draw {
  readonly before: number
  readonly need: number
  readonly after: number
  readonly short: number
  /** The page doesn't list this material, so nobody can say whether it is enough. */
  readonly unknown: boolean
}

/**
 * Projects begin one after the other and take their materials then. This only subtracts the
 * needed amounts from the held ones, in the order of the queue.
 */
export function drawdown(
  stores: readonly Store[],
  line: readonly { readonly needs: readonly Need[] }[],
): readonly (readonly Draw[])[] {
  const left = stores.map((store) => store.held ?? 0)
  return line.map(({ needs }) =>
    stores.map((store, index) => {
      const before = left[index] ?? 0
      const need = needs.find((other) => other.name === store.name)?.amount ?? 0
      const after = Math.max(0, before - need)
      left[index] = after
      const listed = store.held !== null
      return {
        before,
        need,
        after,
        short: listed ? Math.max(0, need - before) : 0,
        unknown: !listed && need > 0,
      }
    }),
  )
}

export interface ShownStore extends Store {
  readonly tone: string
}

const tones = ['teal', 'blue', 'iris', 'mint', 'rose', 'slate']

/**
 * The name of a material gives it its color, so it looks the same on every visit and wherever it
 * stands. Two names that ask for the same color part, always in the same way.
 */
function tonesOf(names: readonly string[]): ReadonlyMap<string, string> {
  const given = new Map<string, string>()
  for (const name of new Set(names.toSorted())) {
    const first = Array.from(name).reduce((sum, sign) => sum * 31 + (sign.codePointAt(0) ?? 0), 7)
    const wishes = tones.map((_, step) => tones[(first + step) % tones.length] ?? '')
    const worn = new Set(given.values())
    given.set(name, wishes.find((tone) => !worn.has(tone)) ?? wishes[0] ?? '')
  }
  return given
}

/** The page's own order, so a material stands in the same place after every change to the line. */
export function shown(stores: readonly Store[]): readonly ShownStore[] {
  const colors = tonesOf(stores.map(({ name }) => name))
  return stores.map((store) => ({ ...store, tone: colors.get(store.name) ?? '' }))
}

/** How many projects of the line the materials cover for certain. */
export function covered(draws: readonly (readonly Draw[])[]): number {
  const dry = draws.findIndex((row) => row.some((draw) => draw.short > 0 || draw.unknown))
  return dry < 0 ? draws.length : dry
}

export function amount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

/**
 * The content of a glass from the top edge to the bottom one. Each step is one project high and
 * narrows where that project takes its part. Widths run from 0 to 1.
 */
export function glassPath(widths: readonly number[], left = 0): string {
  const x = (value: number) => Number((value * 100).toFixed(2))
  const steps = widths.slice(1).map((width, row) => {
    const from = widths[row] ?? 0
    return `V${row * 10 + 2.6}C${x(from)} ${row * 10 + 5.4} ${x(width)} ${row * 10 + 4.6} ${x(width)} ${row * 10 + 7.4}V${row * 10 + 10}`
  })
  return `M${left} 0H${x(widths[0] ?? 0)}${steps.join('')}H${left}Z`
}
