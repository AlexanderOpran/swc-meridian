import type {
  Card,
  Chart,
  CockpitModel,
  Depth,
  Field,
  Level,
  Line,
  Planner,
  Row,
  Setting,
  Ship,
  Sight,
  Spot,
  Tile,
  Voyage,
  Way,
  Weapon,
} from '../features/cockpit/model'
import { painterOf, type Painter } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import {
  concealed,
  controlOf,
  controlsIn,
  fill,
  localKeys,
  noticeIn,
  wordsOf,
  type Control,
} from './controls'
import { imageOf, pixels } from './drawmap'
import { readMap } from './ground'
import { safeDestination } from './navigation'
import { readPageNav } from './page-nav'
import { factOf, isBlank, readMeter } from './swc'

/** A link with its target, because the page opens the galaxy map in a new window. */
function wayOf(link: HTMLAnchorElement | null | undefined): Way | null {
  if (!link?.hasAttribute('href') || !safeDestination(link)) return null
  if (link.onclick || link.matches('[onclick], [ping]')) return null
  return { href: link.href, target: link.target }
}

const quiet = 'script, style, template, noscript, input, select, textarea, button, svg'
const blocks = 'div, p, li, tr, h1, h2, h3, h4'

/**
 * Splits one box of the side panel into lines, each with its first link. The game can fold the
 * whole panel away, so only parts hidden inside the box are skipped.
 */
function linesIn(box: Element): Line[] {
  const lines: Line[] = []
  let text = ''
  let link: HTMLAnchorElement | null = null
  const flush = () => {
    const words = text.trim().replace(/\s+/gu, ' ')
    if (words) lines.push({ ...factOf(words), way: wayOf(link) })
    text = ''
    link = null
  }
  const visit = (parent: Element) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? ''
      if (!(node instanceof HTMLElement) || node.matches(quiet) || concealed(node, box)) continue
      if (node.tagName === 'BR') flush()
      else if (node.matches(blocks)) {
        flush()
        visit(node)
        flush()
      } else {
        if (node instanceof HTMLAnchorElement) link ??= node
        visit(node)
      }
    }
  }
  visit(box)
  flush()
  return lines
}

/** Splits “Aster Vale (7, 9)” into a name and its coordinates. */
function spotOf({ label, value, way }: Line): Spot {
  const [, name = value, at = ''] =
    /^(.*?)\s*\((-?\d+\s*,\s*-?\d+)\)$/u.exec(value) ?? ([] as string[])
  return { label, name, at, way }
}

const worlds = /^(?:sector|system|planet|moon|atmosphere|surface|ground|city|station|room)$/iu

const lineOf = ({ label, value }: Line) => (label ? `${label}: ${value}` : value)

/** Reads the voyage from a box and returns the other lines of the same box as `rest`. */
function readVoyage(
  box: Element,
  lines: readonly Line[],
): { voyage: Voyage; rest: readonly string[] } | null {
  const words = lines.map(lineOf)
  const goal = words.find((line) => /^destination\b/iu.test(line)) ?? ''
  // The game counts this time down in place, so its text is used as it is.
  const clock = wordsOf(box.querySelector('[data-minutes][data-seconds]'))
  const timed = words.find((line) => clock && line.includes(clock)) ?? ''
  if (!goal && !timed) return null
  const first = timed || (words.find((line) => line !== goal) ?? '')
  const at = timed ? timed.indexOf(clock) : first.length
  // The time can be on a line of its own, below the text about the voyage.
  const above = timed && timed === clock ? (words[words.indexOf(timed) - 1] ?? '') : ''
  const lead = first.slice(0, at).trim()
  // The word “in” before the time is shown with the time.
  const joint = timed ? (/\s(in)$/iu.exec(lead)?.[1] ?? '') : ''
  return {
    voyage: {
      text: [above, lead.slice(0, lead.length - joint.length), first.slice(at + clock.length)]
        .map((part) => part.trim())
        .filter(Boolean)
        .join(' '),
      time: timed && `${joint} ${clock}`.trim(),
      destination: goal.replace(/^destination\s*:?\s*/iu, ''),
    },
    rest: words.filter((line) => line !== first && line !== goal && line !== above),
  }
}

/** Names of the controls in a box that this screen only shows as text. */
function controlNames(box: Element): string[] {
  return Array.from(
    box.querySelectorAll<HTMLElement>('a[href], button, input:not([type="hidden"]), select'),
  )
    .filter((control) => !concealed(control, box) && !control.matches('a > *'))
    .map((control) => {
      const key = control.matches('input') ? control : control.querySelector('input')
      return key?.getAttribute('value') ?? wordsOf(control)
    })
    .filter(Boolean)
}

interface Side {
  readonly ship: Ship
  readonly spots: readonly Spot[]
  readonly voyage: Voyage | null
  readonly notes: readonly string[]
  readonly elsewhere: readonly string[]
}

/** Reads the side panel: the ship, its people and party, its location and its voyage. */
function readSide(area: Element): Side | null {
  let name = ''
  let picture: HTMLImageElement | null = null
  let id: Line | null = null
  let voyage: Voyage | null = null
  const people: Line[] = []
  const crowd: Line[] = []
  const spots: Spot[] = []
  const notes: string[] = []
  const elsewhere: string[] = []
  for (const box of area.querySelectorAll(':scope > .tableheader')) {
    const lines = linesIn(box)
    const title = box.querySelector('[id^="rename_"]') ?? box.querySelector('strong')
    const counted = Array.from(box.querySelectorAll<HTMLImageElement>('img[title$=" Size"]'))
    const caption = box.querySelector<HTMLElement>('[data-overlib-caption]')
    const travel = readVoyage(box, lines)
    if (lines.some(({ label }) => label === 'ID')) {
      name = wordsOf(title)
      for (const line of lines)
        if (line.label === 'ID') id = line
        else if (line.label && !isBlank(line.value)) people.push(line)
    } else if (counted.length) {
      for (const image of counted) {
        const holder = image.closest('a') ?? image.parentElement
        const value = wordsOf(holder)
        const way = wayOf(image.closest('a'))
        if (value) crowd.push({ label: image.title, value, way })
      }
    } else if (lines.some(({ label }) => worlds.test(label))) {
      for (const line of lines)
        if (worlds.test(line.label)) spots.push(spotOf(line))
        else notes.push(lineOf(line))
    } else if (travel && !voyage) {
      voyage = travel.voyage
      notes.push(...travel.rest)
      elsewhere.push(...controlNames(box))
    } else if (caption && !lines.length) {
      const { overlibCaption: label = '', overlibText: value = '' } = caption.dataset
      const words = plainText(value)
      if (label && words) crowd.push({ label, value: words, way: null })
    } else if (!lines.length) picture ??= box.querySelector('img')
    else {
      notes.push(...lines.map(lineOf))
      elsewhere.push(...controlNames(box))
    }
  }
  if (!name || !(spots.length || voyage || notes.length)) return null
  const label = picture?.title.trim() ?? ''
  const type = label.endsWith(name) ? label.slice(0, -name.length).trim() : ''
  return {
    ship: { name, type, id, people, crowd, paint: picture && painterOf(picture) },
    spots,
    voyage,
    notes,
    elsewhere,
  }
}

/** The text of markup that the game keeps in an attribute. */
function plainText(markup: string): string {
  return wordsOf(new DOMParser().parseFromString(markup, 'text/html').body)
}

function readWeapon(row: Element): Weapon | null {
  const label = row.querySelector<HTMLElement>('[data-overlib-text]')
  const { label: name, value: count } = factOf(wordsOf(label))
  if (!label || !name || !count) return null
  const about = new DOMParser().parseFromString(label.dataset.overlibText ?? '', 'text/html')
  const facts = Array.from(about.querySelectorAll('li'), (item) => factOf(wordsOf(item)))
  const image = row.querySelector('img')
  return {
    name,
    count,
    facts: facts.filter((fact) => fact.label && fact.label !== 'Quantity'),
    paint: image && painterOf(image, true),
  }
}

const markOf = (image: HTMLImageElement): Line => ({
  label: '',
  value: image.title.trim() || image.alt.trim(),
  way: wayOf(image.closest('a')),
})

/** Null when the card has no title, holds a form control or has a meter that can't be read. */
function readCard(card: Element): Card | null {
  const head = card.querySelector('.cockpit_card_header')
  const title = wordsOf(head)
  const rows: Row[] = []
  const marks: Line[] = []
  const weapons: Weapon[] = []
  if (!title || card.querySelector('form, input, select, textarea, button')) return null
  for (const line of card.querySelectorAll('tr')) {
    const weapon = readWeapon(line)
    if (weapon) {
      weapons.push(weapon)
      continue
    }
    const [first, ...others] = Array.from(line.children)
    const bars = Array.from(line.querySelectorAll('coloured-status-bar3'))
    const meters = bars.map(readMeter).filter((meter) => meter !== null)
    if (meters.length !== bars.length) return null
    const label = wordsOf(first).replace(/\s*:$/u, '')
    const pictures = Array.from(line.querySelectorAll('img'), (image) => ({
      image,
      bar: image.closest('coloured-status-bar3'),
    }))
      .filter(({ bar }) => !bar)
      .map(({ image }) => markOf(image))
      .filter(({ value }) => value)
    const text = others.map(wordsOf).filter(Boolean).join(' ')
    if (meters.length) rows.push({ label, meters, text: '' })
    else if (label && text) rows.push({ label, meters: [], text })
    // A row can repeat one picture to show a level, such as a range. Its name is shown once.
    else if (label && pictures.length)
      rows.push({
        label,
        meters: [],
        text: [...new Set(pictures.map(({ value }) => value))].join(', '),
      })
    else if (label) {
      const fact = factOf(label)
      rows.push({ label: fact.label, meters: [], text: fact.value })
    } else marks.push(...pictures)
  }
  return { title, way: wayOf(head?.querySelector('a')), rows, marks, weapons }
}

const layerOf = (element: Element): Tile['layer'] => {
  if (element.closest('.drawMapTerrain')) return 'ground'
  if (element.closest('.drawMapCities')) return 'site'
  return element.matches('.drawMapTargetHalo') ? 'target' : 'sign'
}

/**
 * Reads the map, which is made of pictures at fixed positions. Null when it isn't an even grid or
 * has no ground picture.
 */
function readChart(region: Element): Chart | null {
  const board = region.querySelector<HTMLElement>('.drawmap')
  if (!board) return null
  const square = Number(board.dataset.squaresize)
  const [width, height] = [pixels(board.style.width), pixels(board.style.height)]
  const [columns, rows] = [width / square, height / square]
  if (!(square > 0) || !Number.isInteger(columns) || !Number.isInteger(rows)) return null
  const tiles: (Tile & { readonly depth: number })[] = []
  for (const element of board.querySelectorAll<HTMLElement>(
    '[class*="drawMap"], [class*="drawMap"] *',
  )) {
    if (!(element instanceof HTMLElement) || element.matches('.semitrans, .hidden, .hidden *'))
      continue
    const image = imageOf(element)
    const { left, top, width: wide, height: high, zIndex } = element.style
    const [x, y, across, down] = [left, top, wide, high].map((value) => pixels(value) / square)
    if (!image || x === undefined || y === undefined || !across || !down) continue
    if (![x, y, across, down].every(Number.isFinite)) return null
    tiles.push({
      layer: layerOf(element),
      x,
      y,
      width: across,
      height: down,
      image,
      depth: Number(zIndex) || 0,
    })
  }
  const edge = board.querySelector('svg.sensorSemiTrans:not(.hidden) path')?.getAttribute('d') ?? ''
  if (!tiles.some(({ layer }) => layer === 'ground')) return null
  return {
    title: wordsOf(region.querySelector('h1, h2, h3')),
    columns,
    rows,
    tiles: tiles.toSorted((a, b) => a.depth - b.depth),
    reach: /^[MLHVZ\d\s.,-]+$/iu.test(edge) ? edge : '',
    scope: `0 0 ${width} ${height}`,
  }
}

function readSight(pane: Element | null, key: (id: string) => number): Sight | null {
  if (!pane) return null
  const chart = readChart(pane)
  if (chart) return { kind: 'map', chart }
  // Only a ground map has layer 0. Any other map that can't be read isn't shown as ground.
  const map = pane.querySelector('.drawmap[data-layer="0"]') && readMap(pane, key)
  if (map) return { kind: 'ground', title: wordsOf(pane.querySelector('h1, h2, h3')), map }
  if (pane.querySelector('.drawmap')) return null
  const layers: Painter[] = Array.from(pane.querySelectorAll('img'), (image) => painterOf(image))
  return layers.length ? { kind: 'window', layers } : null
}

type Input = HTMLInputElement | HTMLSelectElement
type Options = Field['options']

const plainOption = (text: string) => text.replace(/^-+\s*|\s*-+$/gu, '')

// The page is read again on every tick of its clock, so the long list of sectors is kept.
const lists = new WeakMap<HTMLSelectElement, { first: unknown; last: unknown; options: Options }>()
function optionsOf(select: HTMLSelectElement): Options {
  const { options: source } = select
  const [first, last] = [source[0], source[source.length - 1]]
  const known = lists.get(select)
  if (known?.first === first && known?.last === last && known?.options.length === source.length)
    return known.options
  const options = Array.from(source, (option) => ({
    value: option.value,
    label: plainOption(wordsOf(option)),
  }))
  lists.set(select, { first, last, options })
  return options
}

function fieldOf(input: Input, label: string): Field {
  const choice = input instanceof HTMLSelectElement
  return {
    label,
    get value() {
      return input.value
    },
    options: choice ? optionsOf(input) : [],
    min: choice ? '' : input.min,
    max: choice ? '' : input.max,
    enabled: !input.matches(':disabled, [readonly]'),
    get valid() {
      return input.validity.valid
    },
    type: (value) => {
      fill(input, value, ['input'])
    },
    settle: (value) => {
      fill(input, value, ['change'])
    },
    choose: (value) => {
      fill(input, value)
    },
  }
}

const depths: Readonly<Record<string, Depth>> = {
  sectorSelector: 'sector',
  galX: 'system',
  sysX: 'planet',
  surfX: 'surface',
  groundX: 'ground',
}

/** The chosen name of a list, but only while the coordinate fields still match it. */
function nameOf(list: HTMLSelectElement | null, form: HTMLFormElement): string {
  const option = list?.selectedOptions[0]
  if (!option) return ''
  const facts = Object.entries(option.dataset)
  // An option without coordinates is the placeholder or a sector, whose value is a number.
  if (!facts.length) return /^\d+$/u.test(option.value) ? wordsOf(option) : ''
  const held = (name: string) =>
    Array.from(form.elements).find(
      (field): field is HTMLInputElement =>
        field instanceof HTMLInputElement && field.name.toLowerCase() === name,
    )?.value
  return facts.every(([name, value]) => held(name.toLowerCase()) === value) ? wordsOf(option) : ''
}

/**
 * Reads the planner form. Null when it has a control that the screen doesn't show, because the form
 * would send it unseen.
 */
function readPlanner(form: HTMLFormElement, main: Element): Planner | null {
  const known = new Set<Element>()
  const levels: Level[] = []
  const spare: Field[] = []
  const views: Control[] = []
  let travel: Field | null = null
  for (const group of form.children) {
    const label = wordsOf(group.querySelector('strong')).replace(/\s*:$/u, '')
    const lists = Array.from(group.querySelectorAll('select'))
    const [x, y, ...others] = Array.from(
      group.querySelectorAll<HTMLInputElement>('input[type="number"]'),
    )
    const [list] = lists
    if (!label || !(list ?? x)) continue
    if (others.length || lists.length > 1 || !!x !== !!y) return null
    for (const input of [x, y, list]) if (input) known.add(input)
    if (list?.name === 'travelClass') {
      travel = fieldOf(list, label)
      continue
    }
    const depth = depths[x?.name ?? list?.id ?? '']
    if (!depth) return null
    const title = label.replace(/^select\s+/iu, '')
    // The page hides the fields that the chosen kind of travel doesn't use.
    if (concealed(group, form)) {
      if (x && y) spare.push(fieldOf(x, `${title} X`), fieldOf(y, `${title} Y`))
      continue
    }
    levels.push({
      depth,
      label: title,
      x: x ? fieldOf(x, `${title} X`) : null,
      y: y ? fieldOf(y, `${title} Y`) : null,
      list: list ? fieldOf(list, title) : null,
      get name() {
        return nameOf(list ?? null, form)
      },
    })
    for (const link of group.querySelectorAll<HTMLElement>('.link')) {
      const view = controlOf(link, wordsOf(link).replace(/^\(|\)$/gu, ''))
      if (view) views.push(view)
    }
  }
  const submits = Array.from(form.querySelectorAll<HTMLInputElement>('input[type="submit"]'))
  const [submit] = submits
  const reset = form.querySelector<HTMLInputElement>('input[type="reset"]')
  const confirm = controlOf(submit, submit?.value)
  for (const key of [submit, reset]) if (key) known.add(key)
  if (!travel || !levels.length || !confirm || submits.length > 1) return null
  if (controlsIn(form).some((control) => !known.has(control))) return null
  const spinner = main.querySelector('#travel_planner_spinner')
  return {
    title: wordsOf(form.closest('.cockpit_card')?.querySelector('.cockpit_card_header')),
    travel,
    levels,
    spare,
    views,
    confirm,
    reset: controlOf(reset, reset?.value),
    busy: !!spinner && (spinner.childElementCount > 0 || !!wordsOf(spinner)),
    settings: [],
  }
}

/**
 * Reads a card with a single list. Choosing an option acts at once, so the card's explanation is
 * shown with it.
 */
function readSetting(card: Element): Setting | null {
  const title = wordsOf(card.querySelector('.cockpit_card_header'))
  const [list, ...others] = Array.from(
    card.querySelectorAll<Input>('input, select, textarea, button'),
  )
  if (!title || !(list instanceof HTMLSelectElement) || others.length || list.multiple) return null
  return { title, field: fieldOf(list, title), note: wordsOf(card.querySelector('p')) }
}

/**
 * Reads the Cockpit and the Travel Planner. Refuses a page without a named ship, a cockpit without
 * ship stats and a planner with an unknown control.
 */
export function bindCockpit(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .cockpit_layout')
  const root = roots[0]
  if (!root || roots.length > 1) return null
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  const key = localKeys()

  function read(): CockpitModel | null {
    const area = root?.querySelector('.cockpit_info_area')
    const main = root?.querySelector('.cockpit_main_data')
    if (!root?.isConnected || !area || !main) return null
    const boxes = Array.from(main.querySelectorAll('.cockpit_card'))
    const form = main.querySelector('select[name="travelClass"]')?.closest('form') ?? null
    // Room Travel, Equipment and Party use the same frame, but have no planner and no ship stats.
    if (!form && !boxes.some((box) => /^ship stats/iu.test(wordsOf(box.firstElementChild))))
      return null
    const side = readSide(area)
    if (!side) return null
    const plan = form && readPlanner(form, main)
    if (form && !plan) return null
    const elsewhere = [...side.elsewhere]
    const cards: Card[] = []
    const settings: Setting[] = []
    for (const box of boxes) {
      if (form && box.contains(form)) continue
      const card = readCard(box)
      const setting = card ? null : readSetting(box)
      if (card) cards.push(card)
      else if (setting) settings.push(setting)
      else elsewhere.push(wordsOf(box.firstElementChild))
    }
    if (!form && !cards.some(({ title, rows }) => /^ship stats/iu.test(title) && rows.length))
      return null
    const pane = main.querySelector('.cockpit_twin_left')
    const sight = readSight(pane, key)
    return {
      title: plan ? 'Travel Planner' : 'Cockpit',
      place: [side.ship.name],
      notice: noticeIn(flash),
      nav: readPageNav(root),
      ...side,
      elsewhere: [...new Set(elsewhere)].filter(Boolean),
      sight,
      unseen: !sight && !!pane?.childElementCount,
      cards,
      planner: plan && { ...plan, settings },
    }
  }
  return { root, also: flash ? [flash] : [], read }
}
