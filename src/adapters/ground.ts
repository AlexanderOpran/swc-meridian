import type {
  Axis,
  Condition,
  Contact,
  GroundMap,
  GroundModel,
  Patch,
  Report,
  Shot,
  Spot,
  Stance,
  Trip,
  Walk,
} from '../features/ground/model'
import { inOrder, same } from '../features/ground/model'
import type { ScreenBinding } from '../integration/screens'
import { concealed, controlOf, controlsIn, fill, localKeys, noticeIn, wordsOf } from './controls'
import { imageOf, pixels } from './drawmap'
import { plainLink } from './navigation'
import { readPageNav } from './page-nav'
import { sightsOf } from './sights'
import { linesOf } from './swc'

// Read from the player's own pages with one party on open ground, before and during a fight and on
// the way to another square. Ground Travel and the scanner share the frame and the map. A page with anything else in it stays as it is.

const stances: Readonly<Record<string, Stance>> = {
  green: 'friend',
  red: 'enemy',
  purple: 'neutral',
}
const sides: Readonly<Record<Stance, string>> = {
  friend: 'Friendly',
  enemy: 'Enemy',
  neutral: 'Neutral',
  other: '',
}
/** The folder of a picture says what it stands for. Any other folder gives its own name. */
const kinds: Readonly<Record<string, readonly [string, string]>> = {
  npc: ['NPC', 'NPCs'],
  facility: ['facility', 'facilities'],
  city: ['city', 'cities'],
}

/** “…/scanners/creature/Multi_Red.gif” is a group of enemy creatures. */
function contactOf(image: string): Pick<Contact, 'name' | 'stance'> {
  const [, folder = '', file = ''] = /\/scanners\/([a-z]+)\/([\w-]+)\.\w+/iu.exec(image) ?? []
  const parts = file.toLowerCase().split('_')
  const stance = stances[parts.at(-1) ?? ''] ?? 'other'
  const [one, many] = kinds[folder.toLowerCase()] ?? [
    folder.toLowerCase(),
    `${folder}s`.toLowerCase(),
  ]
  const thing = !folder ? 'something' : parts.includes('multi') ? many : one
  const name = [sides[stance], thing].filter(Boolean).join(' ')
  return { stance, name: name.charAt(0).toUpperCase() + name.slice(1) }
}

const spotOf = (value: unknown): Spot | null => {
  if (typeof value !== 'object' || value === null || !('x' in value) || !('y' in value)) return null
  const { x, y } = value
  return Number.isInteger(x) && Number.isInteger(y) ? { x: Number(x), y: Number(y) } : null
}

/** The page writes its fight into two attributes, for its own drawing. */
function listIn(layer: HTMLElement | null, name: 'lasers' | 'explosions'): readonly unknown[] {
  try {
    const list: unknown = JSON.parse(layer?.dataset[name] ?? '[]')
    return Array.isArray(list) ? list.slice(0, 200) : []
  } catch {
    return []
  }
}

/** Null when the ground can't be read: no even squares, no picture or no single map. */
export function readMap(main: Element, key: (id: string) => number): GroundMap | null {
  const boards = main.querySelectorAll<HTMLElement>('.drawmap')
  const [board] = boards
  if (!board || boards.length > 1) return null
  const pitch = Number(board.dataset.squaresize)
  const columns = pixels(board.style.width) / pitch
  const rows = pixels(board.style.height) / pitch
  if (!(pitch > 0) || !Number.isInteger(columns) || !Number.isInteger(rows)) return null
  if (columns < 2 || rows < 2 || columns * rows > 10_000) return null
  const inside = ({ x, y }: Spot) => x >= 0 && y >= 0 && x < columns && y < rows
  const patchOf = ({ style }: HTMLElement): Patch | null => {
    const [x, y, width, height] = [style.left, style.top, style.width, style.height].map(
      (value) => pixels(value) / pitch,
    )
    if (x === undefined || y === undefined || !width || !height) return null
    const whole = [x, y, width, height].every(Number.isInteger)
    return whole && inside({ x, y }) && x + width <= columns && y + height <= rows
      ? { x, y, width, height }
      : null
  }
  const ground = Array.from(board.querySelectorAll<HTMLElement>(':scope > div'), imageOf).find(
    Boolean,
  )
  if (!ground) return null

  const contacts: Contact[] = []
  for (const element of board.querySelectorAll<HTMLElement>('.drawMapScannerIcons > div')) {
    const image = imageOf(element)
    const at = patchOf(element)
    if (!image || element.matches('.hidden')) continue
    if (!at) return null
    const { x, y } = at
    contacts.push({
      key: key(`contact ${x} ${y} ${image}`),
      at: { x, y },
      image,
      ...contactOf(image),
    })
  }
  // The way of a walk is drawn with the same class as the player's own square.
  const halo = board.querySelector<HTMLElement>('.drawMapTargetHalo:not(.drawMapPath > *)')
  const own = halo && patchOf(halo)
  const way = Array.from(board.querySelectorAll<HTMLElement>('.drawMapPath > div'), patchOf)
  const seen = Array.from(
    board.querySelectorAll<HTMLElement>('.drawMapSensors > .sensorSemiTrans:not(svg, .hidden)'),
    patchOf,
  )
  const layer = board.querySelector<HTMLElement>('.drawMapCombatLayer')
  return {
    columns,
    rows,
    ground,
    pitch,
    contacts,
    here: own ? { x: own.x, y: own.y } : null,
    seen: seen.every((patch) => patch !== null) ? seen : [],
    path: way
      .flatMap((patch) => (patch ? [{ x: patch.x, y: patch.y }] : []))
      .filter((spot, index, all) => !same(spot, all[index - 1])),
    shots: listIn(layer, 'lasers').flatMap((value): Shot[] => {
      if (typeof value !== 'object' || value === null || !('from' in value) || !('to' in value))
        return []
      const [from, to] = [spotOf(value.from), spotOf(value.to)]
      return from && to && inside(from) && inside(to) ? [{ from, to }] : []
    }),
    bursts: listIn(layer, 'explosions').flatMap((value) => {
      const spot = spotOf(value)
      return spot && inside(spot) ? [spot] : []
    }),
  }
}

function axisOf(field: Element | null | undefined): Axis | null {
  if (!(field instanceof HTMLInputElement) || field.type !== 'number' || concealed(field))
    return null
  const [min, max] = [Number(field.min || NaN), Number(field.max || NaN)]
  if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min) return null
  return {
    min,
    max,
    get value() {
      return field.value
    },
    set: (value) => fill(field, value),
  }
}

/** The form of Ground Travel: two coordinates and one key. Null when it holds anything else. */
function readWalk(main: Element): Walk | null {
  const form = main.querySelector<HTMLInputElement>('input[name="groundX"]')?.form
  if (!form) return null
  const [first, second, go, ...rest] = controlsIn(form)
  const [x, y] = [axisOf(first), axisOf(second)]
  const known =
    first?.getAttribute('name') === 'groundX' &&
    second?.getAttribute('name') === 'groundY' &&
    go instanceof HTMLInputElement &&
    go.type === 'submit'
  const control = known ? controlOf(go, go.value) : null
  if (!x || !y || !control || rest.length) return null
  return { x, y, label: control.label, enabled: control.enabled, press: control.press }
}

/** The same form while the player walks: the time that is left, and one key to stop. */
function readTrip(main: Element, map?: GroundMap): Trip | null {
  const clock = main.querySelector('.cockpit_card [data-minutes][data-seconds]')
  const card = clock?.closest('.cockpit_card')
  const form = card?.closest('form')
  if (!clock || !card || !form) return null
  const [stop, ...rest] = controlsIn(form)
  const known =
    stop instanceof HTMLInputElement &&
    stop.type === 'submit' &&
    stop.name === 'subaction' &&
    form.querySelector<HTMLInputElement>('input[type="hidden"][name="action"]')?.value === 'Travel'
  const control = known ? controlOf(stop, stop.value) : null
  if (!control || rest.length) return null
  const title = wordsOf(card.querySelector('.cockpit_card_header'))
  const lines = linesOf(card).filter((line) => line !== title)
  // The game counts the time down in place. Its words are taken as they stand.
  const time = wordsOf(clock)
  const timed = lines.find((line) => time && line.includes(time)) ?? lines[0] ?? ''
  const lead = (time ? timed.slice(0, timed.indexOf(time)) : timed).trim()
  const [, text = lead, joint = ''] = /^(.+?)\.\s+(.+)$/u.exec(lead) ?? []
  const [x = NaN, y = NaN] = (/(\d+),\s*(\d+)/u.exec(text) ?? []).slice(1).map(Number)
  return {
    text: text.replace(/\.$/u, ''),
    joint,
    time,
    // A way that leads off this map has no square on it.
    to: map && x < map.columns && y < map.rows ? { x, y } : null,
    // What stands in front of a field ends with a colon. Its key says it here.
    notes: lines.filter((line) => line !== timed && !line.endsWith(':')),
    label: control.label,
    enabled: control.enabled,
    press: control.press,
  }
}

function readConditions(area: Element | null): Condition[] {
  return Array.from(area?.querySelectorAll('.protection_summary') ?? []).flatMap((element) => {
    const label = wordsOf(element.querySelector('.protection_header'))
    const state = element.querySelector('.protection_category')
    const value = wordsOf(state)
    return label && value ? [{ label, value, good: !!state?.matches('.success') }] : []
  })
}

export function bindGround(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .cockpit_layout')
  const root = roots[0]
  const main = root?.querySelector('.cockpit_main_data')
  if (!root || !main || roots.length > 1) return null
  // The cockpit and the planner have the same map. Only these pages have one of these.
  if (!main.querySelector('input[name="groundX"], #vision_summary') && !readTrip(main)) return null
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  const key = localKeys()
  const { lists } = sightsOf(key)

  function readReports(summary: Element | null): Report[] {
    return Array.from(
      summary?.querySelectorAll<HTMLAnchorElement>('.combat_reports > a[href]') ?? [],
    ).flatMap((link) => {
      const message = wordsOf(link.querySelector('.message'))
      if (!message || !plainLink(link)) return []
      const [, title = message, when = ''] = /^(.+?)\s+-\s+(.+)$/u.exec(message) ?? []
      const place = wordsOf(link.querySelector('.position')).replaceAll(/[()]/gu, '')
      return [{ key: key('report ' + link.href), title, when, place, href: link.href }]
    })
  }

  function read(): GroundModel | null {
    if (!root?.isConnected || !main) return null
    const map = readMap(main, key)
    if (!map) return null
    const summary = main.querySelector('#vision_summary')
    const walk = readWalk(main)
    const trip = walk || summary ? null : readTrip(main, map)
    // The map size and the lists have controls of their own. Any other one is not known here.
    const strange = Array.from(
      main.querySelectorAll('input:not([type="hidden"]), select, textarea, button'),
    ).some(
      (control) =>
        !control.closest('#vision_summary, .drawmap') &&
        !control.matches('[name="groundX"], [name="groundY"], [type="submit"][name="subaction"]'),
    )
    if (
      strange ||
      (!walk && !trip && !summary) ||
      (main.querySelector('[name="groundX"]') && !walk)
    )
      return null
    const nav = readPageNav(root)
    const fighting = map.shots.length > 0
    return {
      title: summary ? 'Scanner' : 'Ground Travel',
      place: [],
      notice: noticeIn(flash),
      nav,
      map,
      walk,
      trip,
      notes: Array.from(trip ? [] : main.querySelectorAll('.cockpit_card')).flatMap((card) => {
        const [title, ...lines] = linesOf(card)
        // The map and the form say this better, and here nothing stands “below”.
        return lines.filter(
          (line) => line !== title && !/^(destination:?$|click on the map\b)/iu.test(line),
        )
      }),
      party: wordsOf(root.querySelector('#cockpit_party_info')),
      conditions: readConditions(root.querySelector('.cockpit_info_area')),
      reports: readReports(summary),
      lists: inOrder(lists(summary)),
      calls: fighting
        ? nav
            .flatMap(({ links }) => links)
            .filter(
              ({ label, href, current }) =>
                !!href &&
                !current &&
                (summary ? /^weapons targeting$/iu : /^(scanner|weapons targeting)$/iu).test(label),
            )
            .toReversed()
        : [],
    }
  }
  return { root, also: flash ? [flash] : [], read }
}
