import type { Reading } from '../../integration/screens'
import type { Fact as Line } from '../../adapters/swc'
import type { Load } from '../screens/load'
import type {
  Cell,
  Column,
  Entry,
  Fact,
  Form,
  Gauge,
  GroupAction,
  Noun,
  Reach,
  Step,
  View,
} from './ledger/model'

/** One line of the game's location block, with the coordinates that stand behind the name. */
export interface Spot {
  readonly label: string
  /** Empty for a stretch without a name, such as an atmosphere. */
  readonly name: string
  readonly at: string
  /** The page's own link to its map. */
  readonly map: { readonly href: string; readonly apart: boolean } | null
}

export interface Ship extends Entry {
  /** The number that the game shows for it, with the page's own link. */
  readonly tag: { readonly text: string; readonly href: string } | null
  /** The game's own large picture, which opens over the page. */
  readonly enlarge: (() => void) | null
  /** What its people wrote about it. */
  readonly info: string
  /** From near to far. */
  readonly spots: readonly Spot[]
  readonly gauges: readonly Gauge[]
  /** Two different people. Empty when the page says that nobody is assigned, null when it says nothing. */
  readonly commander: string | null
  readonly pilot: string | null
  /** Labelled lines that Meridian has no place of its own for. */
  readonly lines: readonly Line[]
  /** What the status icons say, such as who may come aboard. */
  readonly marks: readonly string[]
  readonly notes: readonly { readonly text: string; readonly warning: boolean }[]
  readonly steps: readonly Step[]
  /** Its row holds a control that only the original page shows. */
  readonly more: boolean
}

export interface ShipsModel extends Reading {
  readonly noun: Noun
  readonly ships: readonly Ship[]
  /** The game's own words where the list has nothing. */
  readonly empty: string
  /** What the game's own filter says while it narrows the list. */
  readonly filter: string
  /** Which part of the whole list this page holds. Empty when it is all of it. */
  readonly range: string
  readonly pages: readonly { readonly label: string; readonly href: string }[]
  /** The game's own ways to check many at once: all of them, or everything with a tag. */
  readonly sets: readonly { readonly label: string; readonly choose: () => void }[]
  readonly selectNone: (() => void) | null
  readonly reach: Reach | null
  readonly action: GroupAction | null
  /** Tells when a check may have changed on the original page. */
  readonly watch: (changed: () => void) => () => void
}

/** A maximum of zero means that the ship has none. Only a lost value is a breach. */
const lost = (load: Load) => load.max > 0 && load.now <= 0

const known: Readonly<Record<string, { name: string; form: Form; alarm: (load: Load) => string }>> =
  {
    hull: {
      name: 'Hull',
      form: 'plates',
      alarm: (load) => (load.now < load.max ? 'Hull damaged' : ''),
    },
    shields: {
      name: 'Shields',
      form: 'field',
      alarm: (load) => (lost(load) ? 'Shields down' : ''),
    },
    ionic: { name: 'Ionic', form: 'cells', alarm: (load) => (lost(load) ? 'No ionic power' : '') },
  }

/** The bars of the page, each with its own form and with what is wrong with it. */
export function gaugeOf(title: string, load: Load): Gauge {
  const entry = known[title.toLowerCase()]
  return entry
    ? { name: entry.name, form: entry.form, load, alarm: entry.alarm(load) }
    : { name: title, form: 'plain', load, alarm: '' }
}

const figure = (value: number) => value.toLocaleString('en-US')

/** What is on its way back up, such as shields after a fight. Said in the figures of the page. */
export function low(gauges: readonly Gauge[]): string {
  const part = gauges.find(({ load, alarm }) => !alarm && load.now < load.max)
  return part ? `${part.name} ${figure(part.load.now)} of ${figure(part.load.max)}` : ''
}

/** One word for “is it fit to fly”, over the values that it stands for. */
export function fitness({ alarms, gauges }: Ship): Cell | null {
  if (!alarms.length && !gauges.length) return null
  return { kind: 'condition', alarms, state: low(gauges), gauges }
}

const words = (text: string, note = ''): Cell | null =>
  text || note ? { kind: 'words', text: text || note, note: text ? note : '' } : null

/** “Atmosphere 8, 4” or “Docking Bay 2”: the nearest thing that the page can say about where it is. */
export function berth({ spots, place }: Ship): { text: string; at: string } {
  const near = spots.find(({ name, at }) => at || name !== place.at(-1)) ?? spots[0]
  if (!near) return { text: '', at: '' }
  return { text: near.name && near.name !== place.at(-1) ? near.name : near.label, at: near.at }
}

const condition: Column<Ship> = { name: 'Condition', room: 'condition', read: fitness }
const value = (name: string): Column<Ship> => ({
  name,
  room: 'gauge',
  numeric: true,
  read(ship) {
    const gauge = ship.gauges.find((candidate) => candidate.name === name)
    return gauge ? { kind: 'gauge', ...gauge } : null
  },
})
const crew = (role: 'pilot' | 'commander', name: string): Column<Ship> => ({
  name,
  room: 'person',
  mark: role,
  read: ({ [role]: person }) =>
    person === null ? null : { kind: 'person', name: person, vacant: `No ${role}` },
})
const pilot = crew('pilot', 'Pilot')
const commander = crew('commander', 'Commander')
/** What a player does with a ship from here. */
const next: Column<Ship> = {
  name: 'Next step',
  room: 'step',
  read({ steps }) {
    const step = leadStep(steps) ?? steps[0]
    return step ? { kind: 'step', step } : null
  },
}
/** The same way out of every row, small enough to stand beside everything else. */
const course: Column<Ship> = {
  name: 'Course',
  room: 'key',
  read({ steps }) {
    const step = leadStep(steps)
    return step ? { kind: 'step', step, sign: true } : null
  },
}
const outer = (label: string): Column<Ship> => ({
  name: label,
  room: 'spot',
  read({ spots }) {
    const spot = spots.find((candidate) => candidate.label === label)
    return spot ? words(spot.name, spot.at) : null
  },
})
const open: Column<Ship> = {
  name: 'Open to',
  room: 'spot',
  rare: true,
  read: ({ marks }) => words(marks.find((mark) => opens.test(mark))?.replace(opens, '') ?? ''),
}
const extra = (column: Column<Ship>): Column<Ship> => ({ ...column, extra: true })
const opens = /^open to\s+/iu
export const opening = (mark: string) => opens.test(mark)

/**
 * The views stand in the same order as the questions they answer. Where the heading of a group
 * doesn't name the place, the column does.
 */
export function viewsOf(grouped: boolean): readonly [View<Ship>, ...View<Ship>[]] {
  const position: Column<Ship> = {
    name: grouped ? 'Position' : 'Place',
    room: 'state',
    read(ship) {
      const { text, at } = berth(ship)
      const here = grouped ? '' : ship.place.at(-1)
      return here ? words(here, [text, at].filter(Boolean).join(' ')) : words(text, at)
    },
  }
  return [
    {
      id: 'overview',
      name: 'Overview',
      columns: [condition, position, pilot, extra(commander), extra(course)],
    },
    {
      id: 'condition',
      name: 'Condition',
      columns: [value('Hull'), value('Shields'), value('Ionic'), extra(position), extra(pilot)],
    },
    {
      id: 'location',
      name: 'Location',
      columns: [extra(condition), position, outer('System'), extra(outer('Sector')), next],
    },
    {
      id: 'crew',
      name: 'Crew',
      columns: [extra(condition), extra(position), pilot, commander, open],
    },
  ]
}

export const facts: readonly Fact<Ship>[] = [
  {
    id: 'damaged',
    name: 'Damaged',
    phrase: 'damaged',
    icon: 'warning',
    test: (ship) => ship.alarms.length > 0,
  },
  {
    id: 'unpiloted',
    name: 'No pilot',
    phrase: 'without a pilot',
    icon: 'vacant',
    test: (ship) => ship.pilot === '',
  },
]

const order = ['course', 'stats', 'garrison']

/** The same order for every ship, whatever order the page uses. */
export function sortedSteps(steps: readonly Step[]): readonly Step[] {
  const rank = ({ id }: Step) => (order.includes(id) ? order.indexOf(id) : order.length)
  return steps.toSorted((a, b) => rank(a) - rank(b))
}

/** The way to the ship is what a player most often wants of it. */
export function leadStep(steps: readonly Step[]): Step | undefined {
  return steps.find(({ id, enabled }) => id === 'course' && enabled)
}
