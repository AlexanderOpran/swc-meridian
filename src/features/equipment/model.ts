import type { InjectionKey } from 'vue'
import type { Control } from '../../adapters/controls'
import type { PageLink } from '../../adapters/page-nav'
import type { Fact } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { Figure } from '../../settings/model'
import { amount, clean, overBy, type Load, type Unit } from '../screens/load'

/**
 * The places on a body, row by row from head to foot. The game gives each one a single bit as its
 * code. `x` and `y` are its column and row on the screen, for the arrow keys. The last five have no
 * fixed part of the body and stand below it. A place with an unknown code follows them.
 */
export const seats = [
  { code: 1, area: 'head', x: 0, y: 0 },
  { code: 2, area: 'back', x: 2, y: 0 },
  { code: 64, area: 'cloak', x: 0, y: 1 },
  { code: 4, area: 'chest', x: 2, y: 1 },
  { code: 8, area: 'left', x: 0, y: 2 },
  { code: 16, area: 'right', x: 2, y: 2 },
  { code: 512, area: 'left-dual', x: 0, y: 3 },
  { code: 1024, area: 'right-dual', x: 2, y: 3 },
  { code: 32, area: 'belt', x: 0, y: 4 },
  { code: 8192, area: 'legs', x: 2, y: 4 },
  { code: 2048, area: 'spare', x: 0, y: 5 },
  { code: 128, area: 'spare', x: 0.5, y: 5 },
  { code: 256, area: 'spare', x: 1, y: 5 },
  { code: 16384, area: 'spare', x: 1.5, y: 5 },
  { code: 32768, area: 'spare', x: 2, y: 5 },
] as const

export type Area = (typeof seats)[number]['area']

/** What the body shows for a place. A place is aimed at while it is pointed at or on offer. */
export interface Look {
  readonly use: 'worn' | 'free' | 'locked'
  readonly aimed: boolean
}

/** Whether the Equipment screen shows a man or a woman. */
export const figureKey: InjectionKey<Figure> = Symbol('figure')

export interface Check {
  /** Reads the page's own checkbox, because nothing reports its changes. */
  readonly on: () => boolean
  readonly enabled: boolean
  readonly press: () => void
}

/** The game's own words, and their value in kilograms or cubic meters. */
export interface Size {
  readonly text: string
  readonly value: number
}

export interface StatGroup {
  readonly name: string
  readonly facts: readonly (Fact & { readonly href: string })[]
}

export interface Gear {
  readonly key: number
  readonly name: string
  readonly type: string
  readonly rules: string
  /** The heading above it on the page. */
  readonly section: string
  /** The place it is worn on, in the game's words. Empty when nobody wears it. */
  readonly worn: string
  /** The code of its place on this body. Null when it is loose or on somebody else. */
  readonly seat: number | null
  readonly owner: string
  /** Lines that no other field covers, exactly as the game wrote them. */
  readonly lines: readonly string[]
  /** The codes of the places that take it. */
  readonly fits: readonly number[]
  readonly weight: Size | null
  readonly volume: Size | null
  /**
   * It holds other gear. A press on it while something is in hand could stow that thing or pick up
   * the container. The page doesn't say which, so Meridian doesn't offer the press.
   */
  readonly container: boolean
  /** How full a container is. */
  readonly holds: { readonly weight: Load; readonly volume: Load } | null
  readonly stats: readonly StatGroup[]
  readonly flavor: string
  readonly links: readonly PageLink[]
  readonly check: Check | null
  readonly paint: Painter
  /** Presses its picture on the page, which picks it up or puts it back. */
  readonly pick: () => void
  /** The text that the game's own search uses for it. */
  readonly words: string
}

export interface Slot {
  readonly code: number
  readonly name: string
  readonly gear: Gear | null
  /** The game's drawing of the kind of gear that belongs here. */
  readonly outline: Painter | null
  /** Why nothing can go here. Empty for a usable place. */
  readonly locked: string
  /** Presses the thing that is worn here, or the empty place. */
  readonly press: () => void
}

export interface Action {
  readonly choices: readonly {
    readonly value: string
    readonly label: string
    readonly note: string
  }[]
  readonly chosen: () => string
  readonly choose: (value: string) => void
  readonly run: Control
}

export interface EquipmentModel extends Reading {
  /** The name of whoever wears the gear, if the page gives it. */
  readonly wearer: string
  readonly weight: Load | null
  readonly volume: Load | null
  /** Other facts about the body, such as armour. */
  readonly facts: readonly Fact[]
  readonly slots: readonly Slot[]
  readonly gear: readonly Gear[]
  readonly floor: Control
  /** Keys that the game shows for the thing in hand, such as “View Contents”. */
  readonly offers: readonly Control[]
  readonly action: Action | null
  readonly watch: (changed: () => void) => () => void
}

export const suits = (gear: Gear | null | undefined, { code }: Pick<Slot, 'code'>) =>
  !!gear?.fits.includes(code)

/** The gear in the list, and gear on the body that has no card there. */
export function allGear({ gear, slots }: EquipmentModel): readonly Gear[] {
  const listed = new Set(gear.map(({ key }) => key))
  return [
    ...gear,
    ...slots.flatMap((slot) => (slot.gear && !listed.has(slot.gear.key) ? [slot.gear] : [])),
  ]
}

export function ownersOf(gear: readonly Gear[]): readonly string[] {
  return [...new Set(gear.map(({ owner }) => owner).filter(Boolean))]
}

export interface Narrowing {
  readonly slot: Slot | null
  readonly owner: string
  readonly query: string
}

export function shortlist(
  gear: readonly Gear[],
  { slot, owner, query }: Narrowing,
): readonly Gear[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  return gear.filter((item) => {
    if ((slot && !suits(item, slot)) || (owner && item.owner !== owner)) return false
    const text = [item.name, item.type, item.section, item.owner, item.worn, item.words]
      .concat(item.lines)
      .join('\n')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}

/** Gear under the page's headings, in the page's order. */
export function sectionsOf(gear: readonly Gear[]): { name: string; gear: readonly Gear[] }[] {
  return [...new Set(gear.map(({ section }) => section))].map((name) => {
    const own = gear.filter(({ section }) => section === name)
    // The page can list loose gear without a heading.
    const loose = !name && own.every(({ seat }) => seat === null)
    return { name: loose ? 'Not equipped' : name, gear: own }
  })
}

/** “5.6 kg over the limit”, if the body can't carry this as well. Worn gear is already counted. */
export function excess({ weight, volume }: EquipmentModel, gear: Gear | null): string {
  if (!gear?.fits.length || gear.seat !== null) return ''
  const beyond = (load: Load | null, size: Size | null, unit: Unit) => {
    const over = load && size ? overBy(load, size.value) : 0
    return over > 0 ? `${amount(over, unit)} ${unit} over the limit` : ''
  }
  return beyond(weight, gear.weight, 'kg') || beyond(volume, gear.volume, 'm³')
}

/** From this share of a limit on, the load is marked as nearly full. */
const nearly = 0.9

/** What to say about a load near its limit or over it, after a change. Empty while there is room. */
export function strain(load: Load, unit: Unit, change = 0): string {
  const now = clean(load.now + change)
  if (now < load.max * nearly) return ''
  const over = overBy(load, change)
  return over
    ? `${amount(over, unit)} ${unit} over the limit`
    : `${amount(clean(load.max - now), unit)} ${unit} left`
}

/** The names of the places that take this gear, from head to foot. */
export function placesFor(slots: readonly Slot[], gear: Gear): readonly string[] {
  const rank = new Map<number, number>(seats.map(({ code }, index) => [code, index]))
  return slots
    .filter((slot) => suits(gear, slot))
    .toSorted((a, b) => (rank.get(a.code) ?? seats.length) - (rank.get(b.code) ?? seats.length))
    .map(({ name }) => name)
}

/** Where the pointer suggests the thing in hand will go. */
export type Aim = 'body' | 'floor' | null

/**
 * How the load of the body would change. Loose gear adds to it unless it is aimed at the floor.
 * Worn gear takes away from it only when it is aimed at the floor.
 */
export function bodyChange(held: Gear | null, aim: Aim): { weight: number; volume: number } {
  const sign = !held ? 0 : held.seat === null ? Number(aim !== 'floor') : -Number(aim === 'floor')
  return {
    weight: sign * (held?.weight?.value ?? 0) || 0,
    volume: sign * (held?.volume?.value ?? 0) || 0,
  }
}
