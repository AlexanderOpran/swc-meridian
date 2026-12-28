import type { Control } from '../../adapters/controls'
import type { Reading } from '../../integration/screens'
import type { Painter } from '../../integration/paint'

/** One of the market's own lists, such as Ships or Items. */
export interface Category {
  readonly name: string
  readonly href: string
  /** Null where the page gives no number. */
  readonly listed: number | null
}

/** Everything of one type that is on offer. The page shows no price before its own list opens. */
export interface Goods {
  readonly key: number
  readonly name: string
  /** The chapter of the game's rules that describes it, such as “Medical Items”. */
  readonly kind: string
  /** Where that chapter is. Empty when the page has no link to it. */
  readonly rules: string
  readonly listed: number
  /** Lines of the page that Meridian has no place for, in the game's words. */
  readonly rest: readonly string[]
  /** All offers of this type. */
  readonly href: string
  readonly paint: Painter
  /** Opens the large picture. Null when the game has none. */
  readonly enlarge: Control | null
}

/** Whether a player can bid from here, as the page says it. */
export interface Standing {
  readonly text: string
  /** What it takes. */
  readonly terms: string
  readonly warning: boolean
}

export interface MarketModel extends Reading {
  /** The list that is open, such as “Items”. */
  readonly heading: string
  readonly categories: readonly Category[]
  /** The name of the open one. Empty when the page doesn't tell. */
  readonly current: string
  readonly goods: readonly Goods[]
  /** What the page says around its list. */
  readonly words: readonly string[]
  readonly standing: Standing | null
  /** There are bids. Their markup is unknown, so they stay on the original page. */
  readonly bids: boolean
  /** The page has a part or a control that this screen doesn't show. */
  readonly more: boolean
}

export interface Kind {
  readonly name: string
  readonly types: number
  /** The sum of what the page states for each of its types. */
  readonly listed: number
}

export type Order = 'name' | 'listed'

export const figure = (value: number) => value.toLocaleString('en-US')
export const typesOf = (count: number) => `${figure(count)} ${count === 1 ? 'type' : 'types'}`

/** The same order as in the rail, so a hand that knows one of them knows both. */
const rail = [
  'Items',
  'Ships',
  'Vehicles',
  'Droids',
  'Stations',
  'Facilities',
  'Cities',
  'Materials',
]
const seat = (name: string) => (rail.includes(name) ? rail.indexOf(name) : rail.length)

export function arranged(categories: readonly Category[]): Category[] {
  return categories.toSorted((a, b) => seat(a.name) - seat(b.name))
}

/** The mark of its station. The rail says Raw Materials where the market says Materials. */
export const markOf = (category: string) => (category === 'Materials' ? 'Raw Materials' : category)

/** By name. Goods without a kind belong to none of them. */
export function kindsOf(goods: readonly Goods[]): Kind[] {
  const kinds = new Map<string, Kind>()
  for (const { kind: name, listed } of goods) {
    if (!name) continue
    const known = kinds.get(name) ?? { name, types: 0, listed: 0 }
    kinds.set(name, { name, types: known.types + 1, listed: known.listed + listed })
  }
  return Array.from(kinds.values()).toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
}

const wordsIn = (query: string) => query.toLowerCase().split(/\s+/u).filter(Boolean)

/** Every word has to be somewhere in the name or the kind. */
export function found(goods: readonly Goods[], query: string): Goods[] {
  const words = wordsIn(query)
  return goods.filter(({ name, kind }) => {
    const text = `${name} ${kind}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** The page's own order is by name, so it is kept as it came. */
export function ordered(goods: readonly Goods[], order: Order): Goods[] {
  return order === 'name' ? [...goods] : goods.toSorted((a, b) => b.listed - a.listed)
}

export interface Piece {
  readonly text: string
  readonly hit: boolean
}

/** A name cut at the words that were searched for. */
export function pieces(name: string, query: string): Piece[] {
  const words = wordsIn(query)
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`))
  if (!words.length) return [{ text: name, hit: false }]
  // The odd parts of a split are what its group has caught.
  return name
    .split(new RegExp(`(${words.join('|')})`, 'giu'))
    .map((text, index) => ({ text, hit: index % 2 === 1 }))
    .filter(({ text }) => text)
}
