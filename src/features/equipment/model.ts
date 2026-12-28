import type { Control } from '../../adapters/controls'
import type { PageLink } from '../../adapters/page-nav'
import type { Fact } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import { amount, overBy, type Load, type Unit } from '../screens/load'

/**
 * The game numbers the places on a body with one bit each. A place that isn't in this list still
 * shows, after the others. Column and row follow the game's own figure.
 */
export const seats = [
  { code: 64, area: 'cloak', x: 0, y: 0.25 },
  { code: 1, area: 'head', x: 1, y: 0 },
  { code: 2, area: 'back', x: 2, y: 0.25 },
  { code: 8, area: 'left', x: 0, y: 1.45 },
  { code: 4, area: 'chest', x: 1, y: 1 },
  { code: 16, area: 'right', x: 2, y: 1.45 },
  { code: 512, area: 'left-dual', x: 0, y: 2.5 },
  { code: 32, area: 'belt', x: 1, y: 2 },
  { code: 1024, area: 'right-dual', x: 2, y: 2.5 },
  { code: 8192, area: 'legs', x: 1, y: 3 },
  { code: 2048, area: 'spare', x: 3, y: 0 },
  { code: 128, area: 'spare', x: 3, y: 0.75 },
  { code: 256, area: 'spare', x: 3, y: 1.5 },
  { code: 16384, area: 'spare', x: 3, y: 2.25 },
  { code: 32768, area: 'spare', x: 3, y: 3 },
] as const

export interface Check {
  /** The game's own checkbox holds the answer. */
  readonly on: () => boolean
  readonly enabled: boolean
  readonly press: () => void
}

/** What the game prints, and what it comes to in kilograms or cubic meters. */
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
  /** The heading it stands under on the page. */
  readonly section: string
  /** Where it is worn, in the game's words. Empty when nobody wears it. */
  readonly worn: string
  /** The place on the figure beside the list. Null when it isn't on this body. */
  readonly seat: number | null
  readonly owner: string
  /** Lines of another shape, exactly as the game wrote them. */
  readonly lines: readonly string[]
  readonly fits: readonly number[]
  readonly weight: Size | null
  readonly volume: Size | null
  /** It takes other gear. What a press on it does while something is in hand is not known. */
  readonly container: boolean
  /** How full a container is. */
  readonly holds: { readonly weight: Load; readonly volume: Load } | null
  readonly stats: readonly StatGroup[]
  readonly flavor: string
  readonly links: readonly PageLink[]
  readonly check: Check | null
  readonly paint: Painter
  /** The game picks a thing up when its picture is pressed. */
  readonly pick: () => void
  /** More words that the game's own search knows it by. */
  readonly words: string
}

export interface Slot {
  readonly code: number
  readonly name: string
  readonly gear: Gear | null
  /** The game's own drawing of what belongs here. */
  readonly outline: Painter | null
  /** Why nothing can go here. */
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
  /** Whose body this is, when the page says so. */
  readonly wearer: string
  readonly weight: Load | null
  readonly volume: Load | null
  /** What else the page says about the body, such as armour. */
  readonly facts: readonly Fact[]
  readonly slots: readonly Slot[]
  readonly gear: readonly Gear[]
  readonly floor: Control
  /** What the game offers for the thing it has selected. */
  readonly offers: readonly Control[]
  readonly action: Action | null
  readonly watch: (changed: () => void) => () => void
}

export const suits = (gear: Gear | null | undefined, { code }: Pick<Slot, 'code'>) =>
  !!gear?.fits.includes(code)

/** Everything on the page. What is worn without a card of its own counts too. */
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

/** The page's own headings in the page's own order. */
export function sectionsOf(gear: readonly Gear[]): { name: string; gear: readonly Gear[] }[] {
  return [...new Set(gear.map(({ section }) => section))].map((name) => {
    const own = gear.filter(({ section }) => section === name)
    // Loose gear can come without a heading of its own.
    const loose = !name && own.every(({ seat }) => seat === null)
    return { name: loose ? 'Not equipped' : name, gear: own }
  })
}

/** By how much a thing would break a limit of the body. What is on it already counts. */
export function excess({ weight, volume }: EquipmentModel, gear: Gear | null): string {
  if (!gear?.fits.length || gear.seat !== null) return ''
  const beyond = (load: Load | null, size: Size | null, unit: Unit) => {
    const over = load && size ? overBy(load, size.value) : 0
    return over > 0 ? `${amount(over, unit)} ${unit} over the limit` : ''
  }
  return beyond(weight, gear.weight, 'kg') || beyond(volume, gear.volume, 'm³')
}

export type Aim = 'body' | 'floor' | null

/** What is worn keeps weighing on the body until it is on the floor. */
export function bodyChange(held: Gear | null, aim: Aim): { weight: number; volume: number } {
  const sign = !held ? 0 : held.seat === null ? Number(aim !== 'floor') : -Number(aim === 'floor')
  return {
    weight: sign * (held?.weight?.value ?? 0) || 0,
    volume: sign * (held?.volume?.value ?? 0) || 0,
  }
}
