import type { Control } from '../../adapters/controls'
import type { Fact, Meter } from '../../adapters/swc'
import type { Reading } from '../../integration/screens'

type Paint = (canvas: HTMLCanvasElement) => () => void

export interface Gauge {
  /** The bar's own name, such as HP. */
  readonly label: string
  readonly meter: Meter
}

/** A key or a link of the page. */
export interface Act {
  readonly label: string
  readonly note: string
  readonly href: string
  readonly control: Control | null
}

/** One of the page's own checkboxes. It changes without a trace in the document, so ask it. */
export interface Check {
  readonly enabled: boolean
  readonly isOn: () => boolean
  readonly press: () => void
}

export type Stance = 'friend' | 'enemy' | 'neutral' | 'other'

export interface Flag {
  readonly stance: Stance
  readonly label: string
  /** The page's own word on the picture, such as “Red”. */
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
  /** The page hides these until it is asked to show them. */
  readonly friendly: boolean
  /** Null when the page puts it in other words. Those are among the lines then. */
  readonly spot: Spot | null
  readonly slots: number | null
  /** The owner, and whatever else stands below the name. */
  readonly lines: readonly string[]
  readonly squad: readonly Soldier[]
  readonly acts: readonly Act[]
  readonly check: Check
  /** False while the page hides its row. */
  readonly shown: boolean
  /** Everything a search goes by. */
  readonly text: string
}

export interface TargetingModel extends Reading {
  readonly page: 'targeting'
  readonly targets: readonly Target[]
  readonly friendlies: (Check & { readonly label: string; readonly note: string }) | null
  /** What the page says about the group that is chosen. */
  readonly status: string
  readonly attack: Control | null
  readonly clear: Control | null
  /** Words on the page that belong to no target. */
  readonly remarks: readonly string[]
}

/** What the page's own ids call them. */
export type Kind = 'character' | 'npc' | 'creature' | 'droid' | 'unknown'

export interface Weapon {
  readonly key: number
  readonly name: string
  /** The name that somebody gave this very piece. */
  readonly given: string
  /** Whatever else stands beside the name. */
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
  /** The one whose gear stands in the side panel. */
  readonly own: boolean
  /** The page writes no names here. Empty then. */
  readonly name: string
  /** The words across the picture, such as “In Fire Delay”. Empty when there are none. */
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

/** A press here could hit a friend. The page's own mark counts as much as its picture. */
export const isFriend = (target: Pick<Target, 'friendly' | 'flag'>) =>
  target.friendly || target.flag?.stance === 'friend'

/** “2 Marsh ox”, or each type with its number. */
export function kinds(squad: readonly Soldier[]): string {
  const counts = new Map<string, number>()
  for (const { type } of squad) if (type) counts.set(type, (counts.get(type) ?? 0) + 1)
  return Array.from(counts, ([type, count]) => (squad.length > 1 ? `${count} ${type}` : type)).join(
    ', ',
  )
}

/** Every bar of a group with the same name in one. The figures are the sum of the page's own. */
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

/** What is left of a group, by the first bar of each member. */
const strength = ({ squad }: Target) =>
  squad.length
    ? squad.reduce((sum, { gauges }) => sum + (gauges[0]?.meter.value ?? Infinity), 0)
    : Infinity

/** What the page doesn't say comes last. Equal ones keep the order of the page. */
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
  /** From 0 to 1 along the line. */
  readonly at: number
  readonly targets: readonly Target[]
}

export interface Line {
  readonly ticks: readonly { readonly range: number; readonly at: number }[]
  readonly stops: readonly Stop[]
}

/** Everyone with a known range on one line that starts at the player. */
export function rangeLine(targets: readonly Target[]): Line | null {
  const stops = new Map<number, Target[]>()
  for (const target of targets)
    if (target.spot) stops.set(target.spot.range, [...(stops.get(target.spot.range) ?? []), target])
  if (!stops.size) return null
  const far = Math.max(...stops.keys())
  let step = 1
  for (let index = 1; far / step > 10; index++)
    step = ([1, 2, 5][index % 3] ?? 1) * 10 ** Math.floor(index / 3)
  // The farthest one keeps some line behind it.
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
 * The page writes across a picture what keeps someone from firing. It has no word for those who
 * can, so an empty picture of someone alive and armed counts as ready.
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

/** The page shows faces and no names. Several of a kind get the number of their place in the list. */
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
  /** The page's own words for the lower and the upper end. Most have only one. */
  readonly from?: string
  readonly to: string
  /** Instruments with the same scale can be held against each other. */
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

const factIn = (weapon: Weapon, label: string) =>
  weapon.facts.find((fact) => fact.label.toLowerCase() === label.toLowerCase())?.value

function numberIn(weapon: Weapon, label: string): number | null {
  const text = factIn(weapon, label)?.replaceAll(',', '')
  return text && Number.isFinite(Number(text)) ? Number(text) : null
}

export interface Readout {
  readonly label: string
  /** The page's own figures. Empty when it states none for this weapon. */
  readonly text: string
  readonly from: number
  readonly to: number
  readonly max: number
}

export const weaponsOf = (fighter: Fighter) => fighter.mounts.flatMap(({ weapons }) => weapons)
export const damageOf = (weapon: Weapon) => factIn(weapon, damageType) ?? ''
/** What no instrument shows, in the page's own words. */
export const restOf = (weapon: Weapon) =>
  weapon.facts.filter(
    ({ label }) => !Array.from(placed).some((one) => one.toLowerCase() === label.toLowerCase()),
  )

/** The same instruments for every weapon on the page, each on one scale. */
export function readouts(all: readonly Weapon[]): (weapon: Weapon) => readonly Readout[] {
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
        // A figure of another shape is told in words and gets no bar. Each cell of a bar is one
        // point, so the lowest damage lights its own.
        from: whole && low !== null ? Math.max(0, low - 1) : 0,
        to: whole ? high : 0,
        // One point of one would look like the best there is, so a scale has a few cells at least.
        max: Math.max(5, Math.ceil(maxima.get(scale) ?? 0)),
      }
    })
}
