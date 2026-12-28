import type { Control } from '../../adapters/controls'
import type { PageLink } from '../../adapters/page-nav'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'

/** A link that another player wrote. */
export interface TextLink {
  readonly href: string
  readonly target: string
  /** Host name of a link to another site. Empty for a link inside the game. */
  readonly away: string
}

export interface Span {
  readonly text: string
  readonly strong: boolean
  readonly link: TextLink | null
}

export type Line = readonly Span[]

export type Block =
  | { readonly kind: 'text' | 'heading' | 'item'; readonly lines: readonly Line[] }
  | { readonly kind: 'rule' }

/** The text of a letter without its formatting. */
export interface Prose {
  readonly blocks: readonly Block[]
  readonly pictures: number
  /** True when only the original page shows its pictures, colors or layout. */
  readonly decorated: boolean
}

export interface Letter extends Prose {
  /** Counted by the adapter. It is no id of the game. */
  readonly key: number
  /** The time as the page writes it. */
  readonly time: string
  /** Minutes of game time since Year 0, or null when the page's time can't be read. */
  readonly at: number | null
  /** The words in front of the name, such as “Message from”. */
  readonly says: string
  readonly who: string
  /** What the page adds to the name, such as “Quest NPC”. */
  readonly role: string
  /** Address behind the name. Empty when the page has none. */
  readonly profile: string
  readonly face: Painter | null
  /** The first words, for the list. */
  readonly opening: string
  readonly reply: PageLink | null
  readonly remove: Control | null
  /** Other links of the letter, such as “View History”. */
  readonly ways: readonly PageLink[]
  /** Scrolls to the original letter. Works only while the original page is shown. */
  readonly reveal: () => void
}

export interface MailboxModel extends Reading {
  readonly kind: 'letters'
  readonly now: number | null
  readonly letters: readonly Letter[]
  /** Lines of the page that belong to no letter. */
  readonly notes: readonly string[]
  /** The period that the page covers, in its own words. */
  readonly span: string
  readonly older: PageLink | null
}

/** One of the page's event lists. */
export interface Tab {
  readonly name: string
  /** The full label of the page. `name` is the short one. */
  readonly label: string
  readonly count: number
  readonly href: string
  readonly current: boolean
}

/** A select of the page. Picking an option changes the original, which loads a new page. */
export interface Choice {
  readonly name: 'Period' | 'Filter' | 'List'
  readonly options: readonly string[]
  readonly chosen: number
  readonly pick: (index: number) => void
}

export interface Occurrence {
  readonly key: number
  readonly time: string
  readonly at: number | null
  /** The category as the page writes it. */
  readonly kind: string
  readonly icon: Painter | null
  /** The part before the text, such as “You gained 5 XP with the following message:”. */
  readonly phrase: string
  readonly words: Line
  /** Where it happened. Empty for most lists. */
  readonly place: Line
}

/** The fields “See Events 1 - 50” of the page. */
export interface Seek {
  readonly from: string
  readonly to: string
  readonly setFrom: (value: string) => void
  readonly setTo: (value: string) => void
  readonly go: Control
}

export interface EventsModel extends Reading {
  readonly kind: 'events'
  readonly now: number | null
  /** Time of the last visit. Later events are new. */
  readonly seen: number | null
  readonly tabs: readonly Tab[]
  /** Two forms of the same list: the events and the reports about them. Often there is only one. */
  readonly forms: readonly PageLink[]
  readonly choices: readonly Choice[]
  readonly range: { readonly from: number; readonly to: number } | null
  readonly events: readonly Occurrence[]
  readonly notes: readonly string[]
  readonly pages: readonly PageLink[]
  readonly seek: Seek | null
}

export type MessagesModel = MailboxModel | EventsModel

const hour = 60
const day = 24 * hour
const year = 365 * day

export function momentAt(years: number, days: number, hours = 0, minutes = 0): number | null {
  const known = [years, days, hours, minutes].every((part) => Number.isInteger(part) && part >= 0)
  if (!known || days < 1 || days > 365 || hours > 23 || minutes > 59) return null
  return years * year + (days - 1) * day + hours * hour + minutes
}

/** Reads “Year 28 Day 3, 6:12”. A year of the game has 365 days and starts with Day 1. */
export function momentOf(text: string): number | null {
  const match = /year\s*(\d+)\W+day\s*(\d+)\W+(\d{1,2}):(\d{2})/iu.exec(text)
  if (!match) return null
  const [years = -1, days = -1, hours = -1, minutes = -1] = match.slice(1).map(Number)
  return momentAt(years, days, hours, minutes)
}

export const dayOf = (at: number) => Math.floor(at / day)

/** Names the year only when it is not the present one. */
export function dayName(at: number, now: number | null = at): string {
  const name = `Day ${(dayOf(at) % 365) + 1}`
  const years = Math.floor(at / year)
  return now !== null && years === Math.floor(now / year) ? name : `Year ${years}, ${name}`
}

export function clock(at: number): string {
  const minutes = at % day
  return `${Math.floor(minutes / hour)}:${String(minutes % hour).padStart(2, '0')}`
}

export function nearDay(at: number, now: number | null): '' | 'today' | 'yesterday' {
  const days = now === null ? -1 : dayOf(now) - dayOf(at)
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : ''
}

export const wordsIn = (line: Line) => line.map((span) => span.text).join('')

/** The first words of a text in one line. */
export function openingOf(blocks: readonly Block[], limit = 180): string {
  let words = ''
  for (const block of blocks) {
    if (words.length > limit) break
    if (block.kind !== 'rule') words += ` ${block.lines.map(wordsIn).join(' ')}`
  }
  const all = words.trim()
  return all.length > limit ? `${all.slice(0, limit).trimEnd()}…` : all
}

/** Splits “You gained 5 XP with the following message:” from the text that follows. */
export function splitPhrase(line: Line): { readonly phrase: string; readonly words: Line } {
  const [first, ...rest] = line
  const match =
    first && !first.link ? /^(.*?\bwith the following message:)\s*/iu.exec(first.text) : null
  if (!first || !match?.[1]) return { phrase: '', words: line }
  const left = first.text.slice(match[0].length)
  const words = left ? [{ ...first, text: left }, ...rest] : rest
  return words.length ? { phrase: match[1], words } : { phrase: '', words: line }
}

/** Splits a phrase into the words before the amount, “5 XP”, the words after it and the tail. */
export function phraseIn(phrase: string): readonly [string, string, string, string] {
  const [tail = ''] = /\s+with the following message:$/iu.exec(phrase) ?? []
  const shown = phrase.slice(0, phrase.length - tail.length)
  const amount = /[\d,.]*\d\s[A-Z]{2,}\b/u.exec(shown)
  if (!amount) return [shown, '', '', tail]
  const end = amount.index + amount[0].length
  return [shown.slice(0, amount.index), amount[0], shown.slice(end), tail]
}

export interface DayGroup<Entry> {
  readonly id: string
  readonly at: number | null
  readonly entries: readonly Entry[]
}

/** Keeps the order of the page, so an entry without a readable time can split a day in two. */
export function groupDays<Entry extends { readonly at: number | null }>(
  entries: readonly Entry[],
): readonly DayGroup<Entry>[] {
  const groups: { name: string; at: number | null; entries: Entry[] }[] = []
  for (const entry of entries) {
    const name = entry.at === null ? 'unknown' : String(dayOf(entry.at))
    const last = groups.at(-1)
    if (last?.name === name) last.entries.push(entry)
    else groups.push({ name, at: entry.at, entries: [entry] })
  }
  return groups.map(({ name, at, entries: own }, index) => {
    const again = groups.slice(0, index).filter((group) => group.name === name).length
    return { id: again ? `${name} ${again}` : name, at, entries: own }
  })
}

/** The page gives no seconds, so an event in the minute of the last visit counts as seen. */
export const isNew = (event: Occurrence, seen: number | null) =>
  seen !== null && event.at !== null && event.at > seen

export interface Headline {
  readonly lead: string
  readonly rest: string
}

/** Counts what is new. Empty when the page does not list enough to know. */
export function headlineOf(model: EventsModel): Headline {
  const { seen, now, events, range, choices, pages } = model
  if (seen === null) return { lead: '', rest: '' }
  const since = `since ${dayName(seen, now)}, ${clock(seen)}`
  const fresh = events.filter((event) => isNew(event, seen)).length
  const whole =
    (range === null || range.from === 1) &&
    choices.every((choice) => choice.name !== 'Filter' || choice.chosen === 0)
  if (fresh && fresh === events.length && pages.length)
    return { lead: `All ${fresh} on this page are new`, rest: since }
  if (fresh) return { lead: `${fresh} new`, rest: since }
  // “Nothing new” is certain only on the first page of an unfiltered list.
  return whole && events[0]?.at !== null && events.length
    ? { lead: 'Nothing new', rest: since }
    : { lead: '', rest: '' }
}

/** Letters that contain every word of the search. */
export function find(letters: readonly Letter[], text: string): readonly Letter[] {
  const words = text.toLowerCase().split(/\s+/u).filter(Boolean)
  if (!words.length) return letters
  return letters.filter((letter) => {
    const all = [
      letter.who,
      letter.role,
      ...letter.blocks.flatMap((block) => (block.kind === 'rule' ? [] : block.lines.map(wordsIn))),
    ]
      .join(' ')
      .toLowerCase()
    return words.every((word) => all.includes(word))
  })
}

export const counted = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`
