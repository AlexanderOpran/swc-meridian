import type {
  Check,
  Field,
  GroupAction,
  Mark,
  Noun,
  Reach,
  Step,
} from '../features/ships/ledger/model'
import { gaugeOf, type Post, type Ship, type ShipsModel, type Spot } from '../features/ships/model'
import type { Load } from '../features/screens/load'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, controlOf, fill, localKeys, noticeOf, wordsOf, type Notice } from './controls'
import { readInventoryTools, type InventoryTools } from './inventory-tools'
import { plainLink, safeDestination } from './navigation'
import type { PageLink, PageMenu } from './page-nav'
import { factOf, isBlank, linesOf, readMeter, readWhereabouts, type Fact } from './swc'

interface Kind {
  /** As in the game's menu. */
  readonly title: string
  readonly noun: Noun
  /** Roles that every entry has, even while the page leaves one out. */
  readonly roles?: readonly string[]
  /** The market has a category for it. */
  readonly sold?: boolean
}

/**
 * The game lists every kind of property in the same form. Ships were read with entries and
 * Facilities without. The others follow from those two, so a row with any other layout is refused
 * and the game's own list stays. Items have a screen of their own.
 */
const kinds: readonly Kind[] = [
  {
    title: 'Ships',
    noun: { one: 'ship', many: 'ships' },
    roles: ['Pilot', 'Commander'],
    sold: true,
  },
  { title: 'Vehicles', noun: { one: 'vehicle', many: 'vehicles' }, sold: true },
  { title: 'Droids', noun: { one: 'droid', many: 'droids' }, sold: true },
  { title: 'NPCs', noun: { one: 'NPC', many: 'NPCs' } },
  { title: 'Creatures', noun: { one: 'creature', many: 'creatures' } },
  { title: 'Stations', noun: { one: 'station', many: 'stations' }, sold: true },
  { title: 'Facilities', noun: { one: 'facility', many: 'facilities' }, sold: true },
  { title: 'Cities', noun: { one: 'city', many: 'cities' }, sold: true },
  { title: 'Planets', noun: { one: 'planet', many: 'planets' } },
  { title: 'Raw Materials', noun: { one: 'material', many: 'materials' }, sold: true },
]

/** The posts that the game's lists name, with who handles a thing before who is in charge of it. */
const marks: Readonly<Record<string, Mark>> = {
  pilot: 'pilot',
  operator: 'pilot',
  commander: 'commander',
  manager: 'commander',
}

/**
 * Accepts only the player's own lists, such as “My Owned Ships”, “My Assigned Ships” and “My
 * Piloted Ships”.
 */
function kindOf(form: HTMLFormElement): Kind | null {
  const tabs = Array.from(
    form.querySelectorAll('.inventory_header > .inventory_middle > span > .active > a'),
    (tab) => wordsOf(tab),
  )
  if (!tabs.length) return null
  return (
    kinds.find(({ title }) =>
      tabs.every((tab) => new RegExp(`^\\[?my \\p{L}+ ${title}\\]?$`, 'iu').test(tab)),
    ) ?? null
  )
}

const editor = 'input, textarea, select, [contenteditable]'
const amount = (text: string | null) => (text?.trim() ? Number(text.replaceAll(',', '')) : NaN)

/** The page draws the bar after loading. Until then the element around it has the same numbers. */
function readLoad(frame: Element): Load | null {
  const meter = readMeter(frame)
  if (meter) return { now: meter.value, max: meter.max }
  const name = /^(.+)-bar3$/iu.exec(frame.tagName)?.[1]?.toLowerCase() ?? ''
  const now = amount(frame.getAttribute(name))
  const max = amount(frame.getAttribute(name + '-max'))
  return Number.isFinite(now) && Number.isFinite(max) && max >= 0 ? { now, max } : null
}

const frames: Readonly<Record<string, string>> = {
  'HULL-BAR3': 'Hull',
  'SHIELD-BAR3': 'Shields',
  'IONIC-BAR3': 'Ionic',
  'HP-BAR3': 'HP',
}

function readGauges(cell: Element) {
  const named = Object.keys(frames).join(', ')
  const bars = Array.from(cell.querySelectorAll(named + ', coloured-status-bar3')).filter(
    (bar) => !bar.parentElement?.closest(named),
  )
  return bars.flatMap((bar) => {
    const name =
      frames[bar.tagName] ??
      (bar.getAttribute('icon-title') || bar.getAttribute('tooltip-prefix'))?.trim() ??
      ''
    const load = readLoad(bar)
    return name && load ? [gaugeOf(name, load)] : []
  })
}

/** Splits “Cal (-2, -309)” into a name and coordinates. “(8, 4)” has no name. */
function spotOf({ label, value }: Fact, links: readonly HTMLAnchorElement[] = []): Spot {
  const [, name = value, at = ''] = /^(.*?)\s*\((-?\d+\s*,\s*-?\d+)\)$/u.exec(value) ?? []
  const link = name && links.find((candidate) => wordsOf(candidate) === name)
  return {
    label,
    name,
    at,
    map: link && safeDestination(link) ? { href: link.href, apart: !!link.target } : null,
  }
}

function readPlace(cell: Element) {
  const { carrier, inside, insideType, room, places, rest } = readWhereabouts(cell)
  const links = [...cell.querySelectorAll<HTMLAnchorElement>('a[href]')]
  const spots: Spot[] = []
  if (room) spots.push(spotOf({ label: 'Room', value: room }))
  if (inside) spots.push(spotOf({ label: insideType || 'Inside', value: inside }))
  const lines: Fact[] = carrier ? [{ label: 'Carried by', value: carrier }] : []
  for (const line of rest) {
    const spot = spotOf(factOf(line))
    // An unknown label with coordinates is still a place, and a nearer one than those below.
    if (spot.label && spot.at) spots.push(spot)
    else lines.push(factOf(line))
  }
  spots.push(...places.map((place) => spotOf(place, links)))
  const chain = places.flatMap((place) => spotOf(place).name || []).toReversed()
  const only = chain.length || inside ? [] : lines.slice(0, 1).map(({ value }) => value)
  return { spots, lines, moored: !!inside, place: [...chain, ...(inside ? [inside] : only)] }
}

const stepIds: Readonly<Record<string, string>> = {
  'set destination': 'course',
  'show stats': 'stats',
  'infantry garrison': 'garrison',
}

const pictured = (element: Element) => {
  const icon = element.querySelector('img')
  return (icon?.title || icon?.alt || '').trim()
}

/**
 * A plain link keeps its address. One that asks first or opens a window is pressed on the original.
 */
function readStep(element: HTMLElement): Step | null {
  const label = wordsOf(element) || pictured(element) || element.title.trim()
  if (!label) return null
  const step = { id: stepIds[label.toLowerCase()] ?? label, label, reason: '' }
  if (element instanceof HTMLAnchorElement) {
    if (!element.hasAttribute('href') || !safeDestination(element)) return null
    if (plainLink(element))
      return { ...step, href: element.href, enabled: true, press: () => element.click() }
  }
  const control = controlOf(element, label)
  return control && { ...step, href: null, enabled: control.enabled, press: control.press }
}

function checkOf(element: HTMLInputElement | null): Check | null {
  if (element?.type !== 'checkbox') return null
  const control = controlOf(element)
  return {
    on: () => element.checked,
    enabled: control?.enabled ?? false,
    press: () => control?.press(),
  }
}

/** The seven cells of a row by name. Null for any other layout. */
function cellsOf(row: HTMLTableRowElement) {
  const [select, picture, details, location, status, icons, options, ...others] = row.cells
  return select &&
    picture?.matches('.inventory_image') &&
    details &&
    location?.matches('.inventory_location') &&
    status &&
    icons?.matches('.inventoryStatusIcons') &&
    options &&
    !others.length &&
    Array.from(row.cells).every(({ colSpan }) => colSpan === 1)
    ? { select, picture, details, location, status, icons, options }
    : null
}

function readShip(
  row: HTMLTableRowElement,
  added: readonly HTMLTableRowElement[],
  key: (id: string) => number,
  roles: readonly string[],
): Ship | null {
  const cells = cellsOf(row)
  const { id, name: known = '', typename = '' } = row.dataset
  if (!cells || !id || !typename.trim()) return null
  const { picture, details, icons } = cells
  const title = details.querySelector(':scope > strong')
  const written = wordsOf(title)
  // While a name is edited, the attribute of the row still has it.
  const name = title?.querySelector(editor) ? known.trim() : written
  if (!name) return null

  const facts = new Map<string, Fact>()
  const said: string[] = []
  for (const line of linesOf(details)) {
    if (line === written || /^ID\s*#/iu.test(line)) continue
    const fact = factOf(line)
    if (fact.label) facts.set(fact.label.toLowerCase(), fact)
    else said.push(line)
  }
  const editing = !!details.querySelector(editor)
  const person = (role: string) => {
    const fact = facts.get(role)
    if (!fact || (editing && !fact.value)) return null
    return isBlank(fact.value) ? '' : fact.value
  }
  const posts = Object.entries(marks).flatMap(([key, mark]): Post[] => {
    const role = facts.get(key)?.label ?? roles.find((known) => known.toLowerCase() === key)
    return role ? [{ role, mark, name: person(key) }] : []
  })
  const info = facts.get('info')?.value ?? ''
  const where = readPlace(cells.location)
  const gauges = readGauges(cells.status)
  const signs = Array.from(icons.querySelectorAll('img'))
    .filter((icon) => !icon.closest('a, button'))
    .flatMap((icon) => icon.title.trim() || icon.alt.trim() || [])
  if (details.querySelector('.protected-asset-font')) signs.push('Protected')
  const warnings = Array.from(row.querySelectorAll('.warning'), wordsOf)
  const notes = [...said, ...[cells.status, ...added].flatMap(linesOf)].map((text) => ({
    text,
    warning: warnings.some((warning) => warning.includes(text)),
  }))
  const lines = [
    ...where.lines,
    ...Array.from(facts.values()).filter(
      ({ label, value }) =>
        label.toLowerCase() !== 'info' && !(label.toLowerCase() in marks) && !isBlank(value),
    ),
  ]
  const tag = details.querySelector<HTMLAnchorElement>(':scope > a[href]')
  const image = picture.querySelector<HTMLImageElement>('img')
  const large = picture.querySelector<HTMLAnchorElement>('a[href][rel~="lightbox"]')
  const offered = [...icons.querySelectorAll('a'), ...cells.options.querySelectorAll('a, button')]
  const steps = offered
    .map((element) => (element instanceof HTMLElement ? readStep(element) : null))
    .filter((step) => step !== null)
  return {
    key: key(id),
    art: image ? { thumb: painterOf(image, true), full: painterOf(image) } : null,
    enlarge: large ? () => large.click() : null,
    name,
    kind: typename.trim(),
    tag: tag && safeDestination(tag) ? { text: wordsOf(tag), href: tag.href } : null,
    info: isBlank(info) ? '' : info,
    place: where.place,
    moored: where.moored,
    spots: where.spots,
    check: checkOf(cells.select.querySelector('input')),
    gauges,
    alarms: gauges.map(({ alarm }) => alarm).filter(Boolean),
    posts,
    lines,
    marks: signs,
    notes,
    steps,
    more:
      steps.length < offered.length ||
      added.some((extra) => !!extra.querySelector(`a, button, ${editor}`)),
    words: [
      ...posts.map((post) => post.name),
      info,
      tag && wordsOf(tag),
      ...signs,
      ...notes.map(({ text }) => text),
      ...lines.map(({ label, value }) => `${label} ${value}`),
    ].join('\n'),
  }
}

/** Reads all entries of the list. Null when one row has an unknown layout. */
function readRows(table: HTMLTableElement, key: (id: string) => number, roles: readonly string[]) {
  const ships: Ship[] = []
  const said = { empty: '', filter: '' }
  for (const body of table.tBodies) {
    const [row, ...added] = body.rows
    if (!row) continue
    if (row.matches('.inventory_entity_row')) {
      // A hidden ship could be checked and take part in an action unseen, so the list is refused.
      const ship = concealed(row, table) ? null : readShip(row, added, key, roles)
      if (!ship) return null
      ships.push(ship)
      continue
    }
    for (const other of body.rows) {
      if (other.matches('.header') || concealed(other, table)) continue
      if (other.matches('.filter_row')) said.filter = wordsOf(other)
      else if (other.matches('.empty_row')) said.empty = wordsOf(other)
      else return null
    }
  }
  return new Set(ships.map((ship) => ship.key)).size === ships.length ? { ships, ...said } : null
}

type Fillable = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

function labelOf(control: Fillable): string {
  const own = wordsOf(control.labels?.[0])
  if (own) return own
  const pane = control.closest('.input_pane, .name_panel')
  return wordsOf(pane?.querySelector('.input_pane_label, .name_panel_label'))
}

const kindOfField = (control: Fillable): Field['kind'] | null => {
  if (control instanceof HTMLTextAreaElement) return 'long'
  if (control instanceof HTMLSelectElement) return control.multiple ? null : 'list'
  if (control.type === 'checkbox') return 'check'
  if (control.type === 'radio') return 'pick'
  return control.type === 'text' ? 'text' : null
}

function readField(control: Fillable, index: number, group: readonly HTMLInputElement[]) {
  const kind = kindOfField(control)
  if (!kind) return null
  const label =
    kind === 'pick'
      ? wordsOf(control.closest('.action_pane_container')?.querySelector(':scope > strong'))
      : labelOf(control)
  const beside = control.closest('.name_panel_field, .input_pane_field')
  const limit =
    control instanceof HTMLSelectElement || control.maxLength <= 0 ? null : control.maxLength
  const field: Field = {
    key: `${index} ${control.name}`,
    label: label.replace(/\s*:$/u, ''),
    kind,
    hint:
      kind === 'pick'
        ? ''
        : linesOf(beside)
            .join(' ')
            .replace(/^\(|\)$/gu, ''),
    limit,
    enabled: !control.matches(':disabled, [readonly]'),
    options:
      control instanceof HTMLSelectElement
        ? Array.from(control.options, (option) => ({
            value: option.value,
            label: option.text.trim(),
          }))
        : group.map((radio, at) => ({ value: String(at), label: labelOf(radio) })),
    value() {
      if (kind === 'pick') return String(group.findIndex((radio) => radio.checked))
      if (kind === 'check')
        return control instanceof HTMLInputElement && control.checked ? 'on' : ''
      return control.value
    },
    set(value) {
      if (kind === 'pick') group[Number(value)]?.click()
      else if (kind === 'check') {
        if (!!value !== (control instanceof HTMLInputElement && control.checked)) control.click()
      } else if (control.value !== value)
        // An `input` event would open the game's list of suggestions on the covered page.
        fill(control, value, control.matches('.ui-autocomplete-input') ? ['change'] : undefined)
    },
  }
  return field
}

/** Reads the fields of the open action. Null when it has a control that the screen can't show. */
function readFields(pane: HTMLElement): Field[] | null {
  if (pane.querySelector('a, button, input:is([type="button"], [type="submit"], [type="file"])'))
    return null
  const controls = Array.from(
    pane.querySelectorAll<Fillable>('input:not([type="hidden"]), textarea, select'),
  ).filter((control) => !concealed(control, pane))
  const radios = controls.filter(
    (control): control is HTMLInputElement =>
      control instanceof HTMLInputElement && control.type === 'radio',
  )
  const fields = controls.flatMap((control, index) => {
    const group = radios.filter(({ name }) => control.type === 'radio' && name === control.name)
    return group.length && group[0] !== control ? [] : [readField(control, index, group)]
  })
  const read = fields.filter((field) => field !== null)
  return read.length === fields.length ? read : null
}

function readAction(form: HTMLFormElement): GroupAction | null {
  const root = form.querySelector(':scope > .inventory_action_pane')
  const select = root?.querySelector<HTMLSelectElement>('select#eActionType')
  const run = root?.querySelector<HTMLInputElement>('input#button-submit')
  if (!root || !select || !run) return null
  const options = Array.from(select.options, (option) => ({
    value: option.value,
    label: option.text.trim(),
    offered: !option.hidden && !option.disabled,
  }))
  const chosen = select.value
  const panes = Array.from(root.querySelectorAll<HTMLElement>('.action_pane')).filter(
    (pane) => !concealed(pane, form),
  )
  const [pane] = panes
  const fields = pane ? readFields(pane) : []
  const asked = !!chosen && !!root.querySelector(`#action_confirm_pane_${CSS.escape(chosen)}`)
  const closed = !!chosen && !pane && !!root.querySelector(`#action_pane_${CSS.escape(chosen)}`)
  const warning = noticeOf(pane?.querySelector('.warning'))
  // A pane without fields contains only its explanation.
  const help = pane?.querySelector('.action_help_text') ?? (fields?.length ? null : pane)
  return {
    prompt: options.find(({ offered }) => !offered)?.label || 'Choose an action',
    choices: options.filter(({ offered, label }) => offered && label),
    chosen: () => select.value,
    choose: (value) => {
      if (value !== select.value) fill(select, value)
    },
    fields: asked ? [] : (fields ?? []),
    help: warning ? '' : wordsOf(help),
    note: warning,
    run: controlOf(run, run.value.trim()),
    elsewhere: asked
      ? 'The game asks once more before it does this. Finish it on the original page.'
      : closed || panes.length > 1 || !fields
        ? 'Finish this on the original page.'
        : '',
  }
}

/** The selection message that the game shows. The page also contains the others, but hides them. */
function readReach(form: HTMLFormElement): Reach | null {
  const notice = Array.from(
    form.querySelectorAll<HTMLElement>(
      ':scope > :is(#divSelectMsg, #inventory-page-selected, #inventory-page-selected-too-big, #inventory-all-selected)',
    ),
  ).find((element) => !concealed(element) && wordsOf(element))
  if (!notice) return null
  const link = notice.querySelector<HTMLElement>('a')
  const way = link && controlOf(link)
  const text = way ? wordsOf(notice).replace(way.label, '') : wordsOf(notice)
  return {
    text: text
      .replace(/\s+/gu, ' ')
      .replace(/(?:\s*\.)+$/u, '.')
      .trim(),
    way,
  }
}

/** An error, an open question or the page's answer to the last action, in this order. */
function readNotice(form: HTMLFormElement, flash: Element): Notice | null {
  const refusal = wordsOf(form.querySelector('#inventory_action_errors'))
  if (refusal) return { text: refusal, warning: true }
  const question = Array.from(
    form.querySelectorAll<HTMLElement>('#action_confirm_pane > .action_confirm_pane'),
  ).find((pane) => !concealed(pane))
  const title = wordsOf(question?.querySelector('h2'))
  if (title)
    return { text: `The game asks: ${title}. Answer it on the original page.`, warning: true }
  const text = Array.from(flash.querySelectorAll('.flash-msg'), wordsOf).filter(Boolean).join(' ')
  if (!text) return null
  const more = flash.querySelector('a, button, input, select')
  return {
    text: more ? `${text} The original page has more about this.` : text,
    warning: !!flash.querySelector('.flash-red'),
  }
}

/** Each list gets an entry of its own. The views and the tools share one entry each. */
function menusOf(tools: InventoryTools, form: HTMLFormElement): PageMenu[] {
  const link = (label: string, href: string, current = false, note = ''): PageLink => ({
    label,
    note,
    href,
    press: null,
    current,
  })
  const mark = form.querySelector<HTMLAnchorElement>('.inventory_select > .bookmark_area > a[href]')
  const kept = [
    ...tools.panels.map(({ label, press }) => ({ ...link(label, ''), press })),
    ...(tools.tags ? [link('Manage Tags', tools.tags)] : []),
    ...tools.links.map(({ label, href }) => link(label, href)),
    ...(mark && plainLink(mark) ? [link('Bookmark', mark.href, false, mark.title.trim())] : []),
  ]
  return [
    ...tools.tabs.map(({ label, href, current }) => ({
      label,
      links: [link(label, href, current)],
    })),
    { label: 'View', links: tools.views.map((view) => link(view.label, view.href, view.current)) },
    { label: 'Tools', links: kept },
  ].filter(({ links }) => links.length)
}

/** The game's own menu entry. An empty list leads there, because most things are bought. */
function marketOf(page: Document): string {
  const link = Array.from(
    page.querySelectorAll<HTMLAnchorElement>('.menucontentarea a[href]'),
  ).find((candidate) => wordsOf(candidate) === 'Market')
  return link && plainLink(link) ? link.href : ''
}

/**
 * Reads the player's own lists of ships and other property. Refuses other people's lists, an
 * unknown row and a hidden entry.
 */
export function bindShips(column: HTMLElement): ScreenBinding | null {
  const forms = column.querySelectorAll<HTMLFormElement>('div.inventory > form#inventory-form')
  const form = forms[0]
  const kind = form && kindOf(form)
  // The game's answers are above the list. The screen covers both and shows the answers itself.
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  if (!form || !kind || !flash || forms.length > 1) return null
  const key = localKeys()

  function watch(changed: () => void) {
    // The game can answer a check or a button with more checks and fires no event for them, so read
    // again after its own listeners.
    const listen = () => {
      changed()
      setTimeout(changed)
    }
    form?.addEventListener('change', listen)
    form?.addEventListener('click', listen)
    return () => {
      form?.removeEventListener('change', listen)
      form?.removeEventListener('click', listen)
    }
  }

  function read(): ShipsModel | null {
    if (!form?.isConnected || !kind || !flash) return null
    const tables = form.querySelectorAll<HTMLTableElement>(':scope > table.inventory_list_table')
    const tools = readInventoryTools(form)
    const [table] = tables
    const rows =
      table && tables.length === 1 && !concealed(table)
        ? readRows(table, key, kind.roles ?? [])
        : null
    if (!rows || !tools) return null
    const none = tools.choices.find(({ label }) => /^none$/iu.test(label))
    return {
      title: kind.title,
      noun: kind.noun,
      place: [],
      notice: readNotice(form, flash),
      nav: menusOf(tools, form),
      ...rows,
      range: tools.pages.length ? tools.range : '',
      pages: tools.pages,
      sets: tools.choices.filter((choice) => choice !== none),
      selectNone: none ? none.choose : null,
      reach: readReach(form),
      action: readAction(form),
      market: kind.sold && !rows.ships.length ? marketOf(form.ownerDocument) : '',
      watch,
    }
  }
  return { root: form, also: [flash], read }
}
