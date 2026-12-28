import type { Control } from '../../adapters/controls'
import type { Reading } from '../../integration/screens'
import type { Painter } from '../../integration/paint'

/** One list of the market, such as Ships or Items. */
export interface Category {
  readonly name: string
  readonly href: string
  /** Null where the page gives no number. */
  readonly listed: number | null
}

/** All offers of one type. The page shows prices only in the list of its offers. */
export interface Goods {
  readonly key: number
  readonly name: string
  /** The chapter of the game's rules that describes it, such as “Medical Items”. */
  readonly kind: string
  /** The link to that chapter. Empty when the page has none. */
  readonly rules: string
  readonly listed: number
  /** Other lines of the page, in its own words. */
  readonly rest: readonly string[]
  /** The link to the offers. */
  readonly href: string
  readonly paint: Painter
  /** Opens the game's large picture. Null when it has none. */
  readonly enlarge: Control | null
}

/** What the page says about bidding from here. */
export interface Standing {
  readonly text: string
  /** What the player needs in order to bid. */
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
  /** Text of the page around its list. */
  readonly words: readonly string[]
  readonly standing: Standing | null
  /** The player has bids. Their markup is unknown, so only the original page shows them. */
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

/** The same order as in the rail. */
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

/** The name of its glyph. The rail says Raw Materials where the market says Materials. */
export const markOf = (category: string) => (category === 'Materials' ? 'Raw Materials' : category)

/** All kinds by name. Goods without a kind are left out. */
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

/** Goods whose name or kind contains every word. */
export function found(goods: readonly Goods[], query: string): Goods[] {
  const words = wordsIn(query)
  return goods.filter(({ name, kind }) => {
    const text = `${name} ${kind}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** The page already sorts by name. */
export function ordered(goods: readonly Goods[], order: Order): Goods[] {
  return order === 'name' ? [...goods] : goods.toSorted((a, b) => b.listed - a.listed)
}

export interface Piece {
  readonly text: string
  readonly hit: boolean
}

/** Splits a name at the words of the search, to mark them. */
export function pieces(name: string, query: string): Piece[] {
  const words = wordsIn(query)
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`))
  if (!words.length) return [{ text: name, hit: false }]
  // Splitting by a group puts the matches at the odd positions.
  return name
    .split(new RegExp(`(${words.join('|')})`, 'giu'))
    .map((text, index) => ({ text, hit: index % 2 === 1 }))
    .filter(({ text }) => text)
}
