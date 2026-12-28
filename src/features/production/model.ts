import type { Control, Notice } from '../../adapters/controls'
import type { Reading } from '../../integration/screens'

export type Flow = 'running' | 'paused' | 'halted' | 'aborting' | 'idle'

export interface Store {
  readonly name: string
  /** Null when a project needs a material that the page doesn't list. */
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
  /** Read from the original each time, because typing changes no markup that could be observed. */
  readonly value: string
  readonly least: number | null
  readonly most: number | null
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly enabled: boolean
  /** The browser's reason to reject the value, or an empty string. */
  readonly problem: string
  readonly write: (value: string) => void
}

/** The page's form for a new project or for changing one. */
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
  /** Percent done, or null when the page doesn't state it. */
  readonly share: number | null
  readonly due: string
  readonly remaining: string
  readonly takes: string
  /** Materials that the project still has to take. Empty once it has begun. */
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
  /** Why no project can be added, or an empty string. */
  readonly full: string
  readonly materials: { readonly label: string; readonly href: string } | null
}

/** What one project takes from the stock of one material. */
export interface Draw {
  readonly before: number
  readonly need: number
  readonly after: number
  readonly short: number
  /** True when the page doesn't list this material, so nobody can tell whether it is enough. */
  readonly unknown: boolean
}

/**
 * Subtracts the needed amounts from the stock in the order of the queue, because each project takes
 * its materials when it begins.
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
 * Derives a color from the name of each material, so it is the same on every visit. When two names
 * lead to one color, the later name takes the next free color.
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

/** The materials in the page's order, each with its color. */
export function shown(stores: readonly Store[]): readonly ShownStore[] {
  const colors = tonesOf(stores.map(({ name }) => name))
  return stores.map((store) => ({ ...store, tone: colors.get(store.name) ?? '' }))
}

/** How many projects the stock certainly covers. */
export function covered(draws: readonly (readonly Draw[])[]): number {
  const dry = draws.findIndex((row) => row.some((draw) => draw.short > 0 || draw.unknown))
  return dry < 0 ? draws.length : dry
}

export function amount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

/**
 * SVG path for the content of one glass, 10 units high per project. Each step narrows to what is
 * left after that project, with widths from 0 to 1.
 */
export function glassPath(widths: readonly number[], left = 0): string {
  const x = (value: number) => Number((value * 100).toFixed(2))
  const steps = widths.slice(1).map((width, row) => {
    const from = widths[row] ?? 0
    return `V${row * 10 + 2.6}C${x(from)} ${row * 10 + 5.4} ${x(width)} ${row * 10 + 4.6} ${x(width)} ${row * 10 + 7.4}V${row * 10 + 10}`
  })
  return `M${left} 0H${x(widths[0] ?? 0)}${steps.join('')}H${left}Z`
}
