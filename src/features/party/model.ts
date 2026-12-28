import type { Control } from '../../adapters/controls'
import type { Meter } from '../../adapters/swc'
import type { Reading } from '../../integration/screens'

/** Taken from the page's ids. Only an NPC can have a fitout. */
export type Kind = 'character' | 'npc' | 'creature' | 'droid' | 'unknown'

export interface Gauge {
  /** The page's name for the bar, such as HP. */
  readonly label: string
  readonly meter: Meter
}

/** A small picture in the corner of a card, described by its tooltip. */
export interface Mark {
  readonly words: string
  /** What the page says about pressing it. Empty for a plain sign. */
  readonly note: string
  readonly href: string
  readonly control: Control | null
}

/** A button at the foot of a card. */
export interface Act {
  readonly role: 'join' | 'leave' | 'other'
  readonly label: string
  readonly note: string
  readonly href: string
  readonly control: Control | null
}

/** The page's own checkbox. Nothing reports its changes, so it is read each time. */
export interface Check {
  readonly enabled: boolean
  readonly isOn: () => boolean
  readonly press: () => void
}

export interface Member {
  readonly key: number
  readonly name: string
  readonly href: string
  readonly kind: Kind
  /** Null when the page doesn't say. */
  readonly slots: number | null
  /** The job and level, in the page's own words. */
  readonly job: string
  readonly race: string
  readonly owner: string
  /** “Friend”, “Neutral” and so on, from the page's filter. */
  readonly side: string
  /** Lines that no other field covers, exactly as the page has them. */
  readonly rest: readonly string[]
  readonly gauges: readonly Gauge[]
  readonly marks: readonly Mark[]
  readonly acts: readonly Act[]
  readonly check: Check | null
  readonly paint: (canvas: HTMLCanvasElement) => () => void
}

/** People at the same place, under the page's own heading. */
export interface Section {
  readonly name: string
  readonly members: readonly Member[]
  /** What the page says when nobody is there. */
  readonly empty: string
  /** The page shows something here that the adapter couldn't read. */
  readonly unread: boolean
  readonly all: Control | null
}

export interface Order {
  readonly value: string
  readonly group: string
  readonly label: string
  /** What it does, in the page's own words. */
  readonly effect: string
  readonly enabled: boolean
}

export interface Orders {
  readonly list: readonly Order[]
  readonly current: () => string
  readonly choose: (value: string) => void
  readonly send: Control
}

export interface Tactic {
  readonly id: string
  readonly note: string
  readonly control: Control
}

export interface PartyModel extends Reading {
  readonly name: string
  readonly count: number
  readonly free: number
  readonly members: readonly Member[]
  readonly all: Control | null
  readonly tactic: Tactic | null
  readonly near: readonly Section[]
  readonly orders: Orders | null
}

export const amount = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })

export const slotWords = (slots: number) => `${amount(slots)} ${slots === 1 ? 'slot' : 'slots'}`

export const everyone = (model: PartyModel) => [
  ...model.members,
  ...model.near.flatMap((section) => section.members),
]

export type Lamp = 'lit' | 'guest' | 'open'
/** Two halves, because half a slot is the least that anyone takes. */
export type Seat = readonly [Lamp, Lamp]

/** The seats that someone fills: one to three, and an empty one if the slots are unknown. */
export function seatsOf({ slots }: Pick<Member, 'slots'>): readonly Seat[] {
  const halves = Math.round((slots ?? 0) * 2)
  const lamp = (at: number): Lamp => (halves > at ? 'lit' : 'open')
  return Array.from({ length: Math.min(3, Math.max(1, Math.ceil(halves / 2))) }, (_, index) => [
    lamp(index * 2),
    lamp(index * 2 + 1),
  ])
}

/**
 * The free seats. A leftover half slot is a seat with one half taken. `guest` is the number of slots
 * of someone who could join. Their halves are marked if there is room.
 */
export function bench(free: number, guest: number): readonly Seat[] {
  const open = Math.min(80, Math.max(0, Math.round(free * 2)))
  const lamps: Lamp[] = open % 2 ? ['lit'] : []
  lamps.push(...Array.from({ length: open }, (): Lamp => 'open'))
  const halves = Math.round(guest * 2)
  // The half-taken seat comes first, and only a guest of half a slot fits into it.
  const start = open % 2 ? (halves === 1 ? 1 : 2) : 0
  if (halves <= open) lamps.fill('guest', start, Math.min(lamps.length, start + halves))
  return Array.from({ length: lamps.length / 2 }, (_, index) => [
    lamps[index * 2] ?? 'open',
    lamps[index * 2 + 1] ?? 'open',
  ])
}

/** How many slots are missing for this member to join. */
export const shortBy = (free: number, member: Member) => Math.max(0, (member.slots ?? 0) - free)

/** The link to the party this member belongs to, if the page has one. */
export const squad = (member: Member) =>
  member.marks.find((mark) => /\/squad\//u.test(mark.href)) ?? null
/** All other marks. */
export const signs = (member: Member) => member.marks.filter((mark) => mark !== squad(member))

/** For example “Partial Items Equipped”, which means that part of the fitout is missing. */
export const needsLook = (mark: Mark) => /\b(?:partial|missing|no)\b/iu.test(mark.words)

/** Orders that the next press can't undo. They stand last and turn red. */
export const isGrave = ({ label }: Pick<Order, 'label'>) =>
  /^(?:kick|drop all|disband)/iu.test(label)

export interface OrderGroup {
  readonly name: string
  readonly orders: readonly Order[]
}

/** Orders in the page's groups and order. Grave ones go last in their group, a kick last of all. */
export function arrange(orders: readonly Order[]): readonly OrderGroup[] {
  const parts = (order: Order) => /^(?:kick|disband)/iu.test(order.label)
  const stay = orders.filter((order) => !parts(order))
  const groups = Array.from(new Set(stay.map((order) => order.group)), (name) => ({
    name,
    orders: stay
      .filter((order) => order.group === name)
      .toSorted((a, b) => Number(isGrave(a)) - Number(isGrave(b))),
  }))
  const final = orders.filter(parts)
  return final.length ? [...groups, { name: '', orders: final }] : groups
}

export interface Reach {
  /** It is for the whole party, whoever is checked. */
  readonly whole: boolean
  readonly reached: readonly Member[]
  readonly left: readonly Member[]
  /** Why the others are left out. */
  readonly why: string
}

/** Whom an order reaches. The rules come from the description that the page gives each order. */
export function reach(
  { effect }: Pick<Order, 'effect'>,
  checked: readonly Member[],
  party: readonly Member[],
): Reach {
  if (/^your party will\b/iu.test(effect)) return { whole: true, reached: party, left: [], why: '' }
  const [belongs, why] = /within your party/iu.test(effect)
    ? [(member: Member) => party.includes(member), 'not in your party']
    : /selected NPCs\b/u.test(effect)
      ? [(member: Member) => member.kind === 'npc' || member.kind === 'unknown', 'not an NPC']
      : [() => true, '']
  const left = checked.filter((member) => !belongs(member))
  return { whole: false, reached: checked.filter(belongs), left, why: left.length ? why : '' }
}

/** Members that match every word. Covers the texts of the page's own filters and search. */
export function matching(members: readonly Member[], query: string): readonly Member[] {
  const terms = query.toLowerCase().match(/\S+/gu) ?? []
  return members.filter((member) => {
    const text = [member.name, member.job, member.race, member.owner, member.side]
      .concat(member.rest, ...member.marks.map((mark) => mark.words))
      .join('\n')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}
