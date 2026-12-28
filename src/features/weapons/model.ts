import type { Control } from '../../adapters/controls'
import type { Fact, Meter } from '../../adapters/swc'
import type { Reading } from '../../integration/screens'

type Paint = (canvas: HTMLCanvasElement) => () => void

export interface Gauge {
  /** The page's name for the bar, such as HP. */
  readonly label: string
  readonly meter: Meter
}

/** A link or a button of the page. A link has an `href`, a button a `control`. */
export interface Act {
  readonly label: string
  readonly note: string
  readonly href: string
  readonly control: Control | null
}

/** A checkbox of the page. A change leaves no trace in the markup, so call `isOn`. */
export interface Check {
  readonly enabled: boolean
  readonly isOn: () => boolean
  readonly press: () => void
}

export type Stance = 'friend' | 'enemy' | 'neutral' | 'other'

export interface Flag {
  readonly stance: Stance
  readonly label: string
  /** The tooltip of the page's icon, such as “Red”. */
  readonly note: string
}

export interface Soldier {
  readonly key: number
  readonly name: string
  readonly type: string
  readonly gauges: readonly Gauge[]
  readonly paint: Paint | null
}

export interface Spot {
  readonly x: number
  readonly y: number
  readonly range: number
}

export interface Target {
  readonly key: number
  readonly name: string
  readonly href: string
  readonly flag: Flag | null
  /** The page hides friendlies until Show friendlies is on. */
  readonly friendly: boolean
  /** Null if the text has another form. It is then part of `lines`. */
  readonly spot: Spot | null
  readonly slots: number | null
  /** The text below the name, usually the owner. */
  readonly lines: readonly string[]
  readonly squad: readonly Soldier[]
  readonly acts: readonly Act[]
  readonly check: Check
  /** False while the page hides the row. */
  readonly shown: boolean
  /** Lower-case text that the search looks through. */
  readonly text: string
}

export interface TargetingModel extends Reading {
  readonly page: 'targeting'
  readonly targets: readonly Target[]
  readonly friendlies: (Check & { readonly label: string; readonly note: string }) | null
  /** The page's text about the chosen targets, such as “2 selected, 13 slots.” */
  readonly status: string
  readonly attack: Control | null
  readonly clear: Control | null
  /** Text of the page that belongs to no target. */
  readonly remarks: readonly string[]
}

/** Read from the page's ids, such as 10 for an NPC. */
export type Kind = 'character' | 'npc' | 'creature' | 'droid' | 'unknown'

export interface Weapon {
  readonly key: number
  readonly name: string
  /** The name that a player gave this item. */
  readonly given: string
  /** Other text beside the name. */
  readonly note: string
  readonly facts: readonly Fact[]
  readonly paints: readonly Paint[]
}

export interface Mount {
  readonly label: string
  readonly weapons: readonly Weapon[]
}

export interface Fighter {
  readonly key: number
  readonly kind: Kind
  /** The player, whose gear is also in the page's side panel. */
  readonly own: boolean
  /** Empty for most, because the page shows pictures without names. */
  readonly name: string
  /** The text over the picture, such as “In Fire Delay”. Often empty. */
  readonly state: string
  readonly gauges: readonly Gauge[]
  readonly mounts: readonly Mount[]
  readonly acts: readonly Act[]
  readonly paint: Paint | null
}

export interface OverviewModel extends Reading {
  readonly page: 'overview'
  readonly fighters: readonly Fighter[]
  readonly remarks: readonly string[]
}

export type WeaponsModel = TargetingModel | OverviewModel

export const amount = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })

/** True if either the page's list or its icon calls the target a friend. */
export const isFriend = (target: Pick<Target, 'friendly' | 'flag'>) =>
  target.friendly || target.flag?.stance === 'friend'

/** The types in a group with their counts, such as “2 Marsh ox”. */
export function kinds(squad: readonly Soldier[]): string {
  const counts = new Map<string, number>()
  for (const { type } of squad) if (type) counts.set(type, (counts.get(type) ?? 0) + 1)
  return Array.from(counts, ([type, count]) => (squad.length > 1 ? `${count} ${type}` : type)).join(
    ', ',
  )
}

/** Adds up the bars of all members that share a name. */
export function together(squad: readonly Soldier[]): readonly (Gauge & { count: number })[] {
  const sums = new Map<string, { value: number; max: number; count: number }>()
  for (const { label, meter } of squad.flatMap(({ gauges }) => gauges)) {
    const sum = sums.get(label) ?? { value: 0, max: 0, count: 0 }
    sums.set(label, {
      value: sum.value + meter.value,
      max: sum.max + meter.max,
      count: sum.count + 1,
    })
  }
  return Array.from(sums, ([label, { value, max, count }]) => {
    const text = `${amount(value)} / ${amount(max)}`
    const percent = Math.min(100, Math.max(0, (value / max) * 100))
    return { label, count, meter: { value, max, percent, text, note: text } }
  })
}

export type Order = 'listed' | 'near' | 'weak'

export const orders: readonly { readonly value: Order; readonly label: string; note: string }[] = [
  { value: 'listed', label: 'As listed', note: 'The order of the original page' },
  { value: 'near', label: 'Nearest', note: 'The shortest range first' },
  { value: 'weak', label: 'Weakest', note: 'The lowest health first, all members together' },
]

/** Remaining health of a group. The first bar of a member is its health or hull. */
const strength = ({ squad }: Target) =>
  squad.length
    ? squad.reduce((sum, { gauges }) => sum + (gauges[0]?.meter.value ?? Infinity), 0)
    : Infinity

/** Targets without a value come last. Equal ones keep the page's order. */
export function sorted(targets: readonly Target[], order: Order): readonly Target[] {
  const by = {
    listed: () => 0,
    near: ({ spot }: Target) => spot?.range ?? Infinity,
    weak: strength,
  }[order]
  return targets.toSorted((a, b) => {
    const [first, second] = [by(a), by(b)]
    return first === second ? a.key - b.key : first - second
  })
}

export function matching(targets: readonly Target[], query: string): readonly Target[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  return targets.filter(({ text }) => terms.every((term) => text.includes(term)))
}

export interface Stop {
  readonly range: number
  /** Position on the line, from 0 to 1. */
  readonly at: number
  readonly targets: readonly Target[]
}

export interface Line {
  readonly ticks: readonly { readonly range: number; readonly at: number }[]
  readonly stops: readonly Stop[]
}

/** Places every target with a known range on a scale that starts at the player. */
export function rangeLine(targets: readonly Target[]): Line | null {
  const stops = new Map<number, Target[]>()
  for (const target of targets)
    if (target.spot) stops.set(target.spot.range, [...(stops.get(target.spot.range) ?? []), target])
  if (!stops.size) return null
  const far = Math.max(...stops.keys())
  let step = 1
  for (let index = 1; far / step > 15; index++)
    step = ([1, 2, 5][index % 3] ?? 1) * 10 ** Math.floor(index / 3)
  // The scale ends at the next step beyond the farthest target.
  const end = (Math.floor(far / step) + 1) * step
  return {
    ticks: Array.from({ length: end / step + 1 }, (_, index) => ({
      range: index * step,
      at: (index * step) / end,
    })),
    stops: Array.from(stops, ([range, group]) => ({ range, at: range / end, targets: group })).sort(
      (a, b) => a.range - b.range,
    ),
  }
}

export type Readiness = 'ready' | 'waiting' | 'unarmed' | 'down'

/**
 * The page only marks who can't fire. Someone alive and armed without such a mark counts as ready.
 */
export function readiness({ state, gauges, mounts }: Fighter): Readiness {
  if (state) return 'waiting'
  if (!mounts.some(({ weapons }) => weapons.length)) return 'unarmed'
  return gauges[0]?.meter.value === 0 ? 'down' : 'ready'
}

export const readyWords: Readonly<Record<Exclude<Readiness, 'waiting'>, string>> = {
  ready: 'Ready',
  unarmed: 'No weapon',
  down: 'No health left',
}

export const stateOf = (fighter: Fighter) => {
  const now = readiness(fighter)
  return now === 'waiting' ? fighter.state : readyWords[now]
}

const kindWords: Readonly<Record<Kind, string>> = {
  character: 'Character',
  npc: 'NPC',
  creature: 'Creature',
  droid: 'Droid',
  unknown: 'Squad member',
}

/** Names for the squad. The page gives none, so members of a kind are numbered: “NPC 1”. */
export function called(fighters: readonly Fighter[]): ReadonlyMap<number, string> {
  const names = new Map<number, string>()
  const word = (fighter: Fighter) => fighter.name || (fighter.own ? 'You' : kindWords[fighter.kind])
  for (const fighter of fighters) {
    const alike = fighters.filter((other) => word(other) === word(fighter))
    names.set(
      fighter.key,
      alike.length > 1 ? `${word(fighter)} ${alike.indexOf(fighter) + 1}` : word(fighter),
    )
  }
  return names
}

interface Instrument {
  readonly label: string
  /** The page's label of the lower value. Only damage has one. */
  readonly from?: string
  readonly to: string
  /** Columns with the same scale share one maximum, so their bars can be compared. */
  readonly scale: string
}

const instruments: readonly Instrument[] = [
  { label: 'Firepower', to: 'Firepower', scale: 'power' },
  { label: 'Damage', from: 'Minimum Damage', to: 'Maximum Damage', scale: 'damage' },
  { label: 'Optimum range', to: 'Optimum Range', scale: 'range' },
  { label: 'Drop off', to: 'Drop Off', scale: 'range' },
  { label: 'Maximum hits', to: 'Maximum Hits', scale: 'hits' },
  { label: 'Tracking', to: 'Tracking', scale: 'tracking' },
]

const damageType = 'Damage Type'
const placed = new Set(instruments.flatMap(({ from, to }) => [from ?? to, to]).concat(damageType))

/** Any weapon whose facts carry the page's labels. The Cockpit has a type of its own. */
type Stated = Pick<Weapon, 'facts'>

const factIn = (weapon: Stated, label: string) =>
  weapon.facts.find((fact) => fact.label.toLowerCase() === label.toLowerCase())?.value

function numberIn(weapon: Stated, label: string): number | null {
  const text = factIn(weapon, label)?.replaceAll(',', '')
  return text && Number.isFinite(Number(text)) ? Number(text) : null
}

export interface Readout {
  readonly label: string
  /** The page's figures, or empty if it states none for this weapon. */
  readonly text: string
  readonly from: number
  readonly to: number
  readonly max: number
}

export const weaponsOf = (fighter: Fighter) => fighter.mounts.flatMap(({ weapons }) => weapons)
/** The type alone reads well under a name, such as “Energy (Light)”. “None” needs its label. */
export function damageOf(weapon: Stated): string {
  const type = factIn(weapon, damageType) ?? ''
  return /^none$/iu.test(type) ? `${damageType}: ${type}` : type
}
/** Facts of the page that have no column. */
export const restOf = (weapon: Stated) =>
  weapon.facts.filter(
    ({ label }) => !Array.from(placed).some((one) => one.toLowerCase() === label.toLowerCase()),
  )

/** Returns the columns of a weapon. All weapons of the page share columns and scales. */
export function readouts(all: readonly Stated[]): (weapon: Stated) => readonly Readout[] {
  const maxima = new Map<string, number>()
  for (const { to, from, scale } of instruments)
    for (const weapon of all)
      maxima.set(
        scale,
        Math.max(
          maxima.get(scale) ?? 0,
          numberIn(weapon, to) ?? 0,
          (from && numberIn(weapon, from)) || 0,
        ),
      )
  const used = instruments.filter(({ to, from }) =>
    all.some((weapon) => factIn(weapon, to) || (from && factIn(weapon, from))),
  )
  return (weapon) =>
    used.map(({ label, to, from, scale }) => {
      const texts = [from && factIn(weapon, from), factIn(weapon, to)].filter(Boolean)
      const high = numberIn(weapon, to)
      const low = from ? numberIn(weapon, from) : null
      const whole = high !== null && (!from || low !== null)
      return {
        label,
        text: texts[0] === texts[1] ? (texts[0] ?? '') : texts.join('–'),
        // Text that is no number gets no bar. A range includes its lowest point, so 5–8 starts
        // at 4.
        from: whole && low !== null ? Math.max(0, low - 1) : 0,
        to: whole ? high : 0,
        // At least 5, or a value of 1 could fill the whole bar.
        max: Math.max(5, Math.ceil(maxima.get(scale) ?? 0)),
      }
    })
}
