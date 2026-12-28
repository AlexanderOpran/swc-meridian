import type {
  Act,
  Check,
  Fighter,
  Flag,
  Gauge,
  Kind,
  Mount,
  OverviewModel,
  Soldier,
  Spot,
  Stance,
  Target,
  TargetingModel,
  Weapon,
} from '../features/weapons/model'
import { painterOf } from '../integration/paint'
import type { Reading, ScreenBinding } from '../integration/screens'
import {
  concealed,
  controlOf,
  controlsIn,
  localKeys,
  noticeIn,
  wordsOf,
  type Control,
} from './controls'
import { plainLink } from './navigation'
import { readPageNav } from './page-nav'
import { factOf, readMeter } from './swc'

// Read from one saved copy of each page: one group of two hostile creatures as the only target, and
// a squad of two that was in fire delay. Friendlies, squads of others, someone who is ready to fire
// and the page's words for an empty list have not been seen.

type Key = (id: string) => number
type Page = Omit<TargetingModel, keyof Reading> | Omit<OverviewModel, keyof Reading>

const groupForm = ':scope > form#group-attack-form'
const touchable = 'a, button, input:not([type="hidden"]), select, textarea'
const pressable = 'a, button, input[type="submit"], input[type="button"]'

/** The numbers in front of every id, as in the addresses of the inventory menu. */
const kinds: Readonly<Record<string, Kind>> = {
  1: 'character',
  10: 'npc',
  11: 'creature',
  13: 'droid',
}

/** The page draws a target in one of these colors. Room Travel shows the same pictures with words. */
const colors: Readonly<Record<string, Stance>> = {
  red: 'enemy',
  green: 'friend',
  purple: 'neutral',
  enemy: 'enemy',
  friend: 'friend',
  neutral: 'neutral',
}
const stances: Readonly<Record<Exclude<Stance, 'other'>, string>> = {
  enemy: 'Enemy',
  friend: 'Friend',
  neutral: 'Neutral',
}

/** Words that the game keeps as markup in an attribute. The document they go into does nothing. */
const inert = (markup: string | undefined) =>
  new DOMParser().parseFromString(markup ?? '', 'text/html').body

/** “Marsh ox <em>Alpha</em>” is a type and the name of this one. */
function titleOf(picture: Element | null): { type: string; name: string } {
  const link = picture?.closest<HTMLElement>('[data-title]')
  const about = inert(link?.dataset.title)
  const words = wordsOf(about)
  const name = wordsOf(about.querySelector('em'))
  if (name && words.endsWith(name)) return { type: words.slice(0, -name.length).trim(), name }
  return { type: '', name: words || picture?.getAttribute('alt')?.trim() || '' }
}

/** The lines below a name. A row that the page hides is read as well, because its check counts. */
function linesBelow(title: Element): string[] {
  const lines = ['']
  for (let node = title.nextSibling; node; node = node.nextSibling) {
    if (node instanceof Element && node.matches('br')) lines.push('')
    else if (node instanceof Element && !node.matches('form, img, ' + touchable))
      lines.push(lines.pop() + wordsOf(node))
    else if (node.nodeType === Node.TEXT_NODE) lines.push(lines.pop() + (node.textContent ?? ''))
  }
  return lines.map((line) => line.trim().replace(/\s+/gu, ' ')).filter(Boolean)
}

/** Null when one of the bars can't be read, because half of somebody's health would mislead. */
function gaugesIn(within: Element): Gauge[] | null {
  const bars = Array.from(within.querySelectorAll('coloured-status-bar3'))
  const gauges = bars.map((bar) => {
    const meter = readMeter(bar)
    return meter && { label: bar.getAttribute('tooltip-prefix')?.trim() ?? '', meter }
  })
  const read = gauges.filter((gauge) => gauge !== null)
  return read.length === bars.length ? read : null
}

/** The page's own keys. It puts a button inside a link that leads somewhere. */
function actsIn(within: Element | null): Act[] {
  const keys = within?.querySelectorAll<HTMLElement>(pressable)
  return Array.from(keys ?? []).flatMap((element): Act[] => {
    if (element.parentElement?.closest('a, button, strong')) return []
    const inner = element.querySelector<HTMLElement>('input[type="button"], button') ?? element
    const label = inner.getAttribute('value')?.trim() || wordsOf(inner)
    const control = controlOf(inner, label)
    if (!label || !control) return []
    const link = element instanceof HTMLAnchorElement && plainLink(element) ? element.href : ''
    return [
      {
        label,
        note: inner.title.trim() || element.title.trim(),
        href: link,
        control: link ? null : control,
      },
    ]
  })
}

/** A checked row is sent with the group even while the page hides it, so its check stays in reach. */
function checkOf(box: HTMLInputElement): Check {
  return {
    enabled: !box.disabled,
    isOn: () => box.checked,
    press() {
      if (box.isConnected && !box.disabled) box.click()
    },
  }
}

function flagOf(picture: HTMLImageElement | null | undefined): Flag | null {
  const note = picture?.title.trim() || picture?.alt.trim()
  if (!note) return null
  const stance = colors[/^\p{L}+/u.exec(note)?.[0].toLowerCase() ?? ''] ?? 'other'
  return { stance, label: stance === 'other' ? note : stances[stance], note }
}

/** “At 1, 13 range 3”. */
function spotOf(line: string): Spot | null {
  const [, x, y, range] =
    /^at\s+(-?\d+)\s*,\s*(-?\d+)\s*,?\s*range\s*:?\s*(\d+(?:\.\d+)?)$/iu.exec(line) ?? []
  return range === undefined ? null : { x: Number(x), y: Number(y), range: Number(range) }
}

/**
 * Words between the parts that this screen reads. Null when there is a control among them, because
 * nobody would find it here.
 */
function remarksIn(parts: Iterable<Element>): string[] | null {
  const remarks: string[] = []
  for (const part of parts) {
    if (concealed(part)) continue
    if (part.matches(touchable) || part.querySelector(touchable)) return null
    const words = wordsOf(part)
    if (words) remarks.push(words)
  }
  return remarks
}

/** Something to touch in a row that this screen wouldn't offer. */
const oddIn = (row: Element, isKnown: (control: Element) => boolean) =>
  Array.from(row.querySelectorAll(touchable)).some((control) => !isKnown(control))

function readSquad(cell: Element | null, key: Key, id: string): Soldier[] | null {
  const squad = Array.from(cell?.querySelectorAll('.squaddie') ?? [], (element, index) => {
    const picture = element.querySelector('img')
    const gauges = gaugesIn(element)
    return (
      gauges && {
        key: key(`${id} member ${index}`),
        ...titleOf(picture),
        gauges,
        paint: picture && painterOf(picture),
      }
    )
  })
  const read = squad.filter((soldier) => soldier !== null)
  return read.length === squad.length ? read : null
}

function readTarget(row: HTMLElement, box: HTMLInputElement, key: Key): Target | null {
  const title = row.querySelector('strong')
  const name = wordsOf(title)
  const cell = title?.closest('td')
  const members = row.querySelector('.squadmembers')
  const squad = readSquad(members, key, box.value)
  if (!title || !name || !cell || !squad || !box.value) return null
  const link = title.querySelector('a') ?? title.closest('a')
  const odd = oddIn(
    row,
    (control) =>
      control === box ||
      control === link ||
      !!control.closest('.squaddie') ||
      (cell.contains(control) && control.matches(pressable)),
  )
  if (odd) return null
  const picture = Array.from(row.querySelectorAll('img')).find(
    (image) => !members?.contains(image) && !cell.contains(image),
  )
  const flag = flagOf(picture)
  const lines = linesBelow(title)
  const spot = lines.map(spotOf).find((found) => found !== null) ?? null
  const slots = box.dataset.slots?.trim() ?? ''
  const words = lines.filter((line) => !spotOf(line))
  // The page searches these words. The ids among them are no use to anyone.
  const sought = row.dataset.searchtext?.replace(/\b\d{5,}\b/gu, '') ?? ''
  return {
    key: key(box.value),
    name,
    href: link && plainLink(link) ? link.href : '',
    flag,
    friendly: row.dataset.friendly === '1',
    spot,
    slots: /^\d*\.?\d+$/u.test(slots) ? Number(slots) : null,
    lines: words,
    squad,
    acts: actsIn(cell),
    check: checkOf(box),
    shown: !concealed(row),
    text: [name, flag?.label, ...lines, ...squad.flatMap((one) => [one.name, one.type]), sought]
      .join('\n')
      .toLowerCase(),
  }
}

/** They come and go with the first and the last check. */
const buttonOf = (control: HTMLInputElement | null): Control | null =>
  controlOf(control, control?.value.trim())

function readTargeting(main: HTMLElement, key: Key): Page | null {
  const group = main.querySelector<HTMLFormElement>(groupForm)
  const heading = main.querySelector(':scope > h2')
  const chosen = main.querySelector<HTMLElement>('#selected-target-section')
  const table = main.querySelector('#target-table')
  const toggle = main.querySelector<HTMLInputElement>(
    'input#show-friendlies-toggle[type="checkbox"]',
  )
  const send = main.querySelector<HTMLInputElement>('#group-attack-submit')
  const clear = main.querySelector<HTMLInputElement>('#group-attack-clear')
  const filter = main.querySelector('.qs_filter')
  if (!group || !heading) return null
  const known = new Set<Element | null>([toggle, filter, send, clear])
  const targets: Target[] = []
  const loose: Element[] = Array.from(main.children).filter(
    (part) => ![heading, group, chosen, table].includes(part),
  )
  // The page moves a row into a table of its own as soon as it is checked.
  for (const row of main.querySelectorAll<HTMLElement>(
    '#selected-target-table tr, #target-table tr',
  )) {
    const box = row.querySelector<HTMLInputElement>('input[type="checkbox"][name="targets[]"]')
    const target = box && readTarget(row, box, key)
    // A list with a gap would hide someone who can be shot at, or who already is a target.
    if (box && !target) return null
    if (target) {
      targets.push(target)
      known.add(box)
    } else loose.push(row)
  }
  if (new Set(targets.map((target) => target.key)).size < targets.length) return null
  // Nothing may go along with the attack that this screen doesn't show.
  const hidden = controlsIn(group).some((field) => !known.has(field))
  const strange = [heading, ...(chosen ? [chosen] : [])].some((part) =>
    Array.from(part.querySelectorAll(touchable)).some(
      (control) => !known.has(control) && !control.closest('tr'),
    ),
  )
  const remarks = remarksIn(loose)
  if (hidden || strange || !remarks) return null
  const label = toggle?.closest('label')
  const status = main.querySelector('#group-attack-status')
  return {
    page: 'targeting',
    // In the order in which the page listed them first, so nobody changes seats with a check.
    targets: targets.toSorted((a, b) => a.key - b.key),
    friendlies:
      toggle && !concealed(toggle)
        ? { ...checkOf(toggle), label: wordsOf(label), note: label?.title.trim() ?? '' }
        : null,
    status: status && !concealed(status) ? wordsOf(status) : '',
    attack: buttonOf(send),
    clear: buttonOf(clear),
    remarks,
  }
}

function readWeapon(entry: Element, key: Key, id: string): Weapon | null {
  const line = entry.querySelector('.weapon-entry-name')
  const label = line?.querySelector<HTMLElement>('[data-overlib-text]')
  const name = wordsOf(label) || wordsOf(line)
  if (!name) return null
  const pictures = Array.from(entry.querySelectorAll<HTMLImageElement>('.weapon-entry-images img'))
  const facts = Array.from(inert(label?.dataset.overlibText).querySelectorAll('li'), (item) =>
    factOf(wordsOf(item)),
  )
  const { type, name: given } = titleOf(pictures[0] ?? null)
  return {
    key: key(id),
    name,
    given: type && given !== name ? given : '',
    note: label ? wordsOf(line).replace(name, '').trim() : '',
    facts: facts.filter((fact) => fact.label && fact.value),
    paints: pictures.map((picture) => painterOf(picture)),
  }
}

function readMounts(cell: Element, key: Key, id: string): Mount[] | null {
  let whole = true
  const mounts = Array.from(cell.querySelectorAll('.weapon-category'), (part, at) => ({
    label: wordsOf(part.querySelector('.weapon-category-label')),
    weapons: Array.from(part.querySelectorAll('.weapon-entry')).flatMap((entry, index) => {
      const weapon = readWeapon(entry, key, `${id} weapon ${at} ${index}`)
      whole &&= !!weapon
      return weapon ? [weapon] : []
    }),
  }))
  return whole ? mounts.filter(({ weapons }) => weapons.length) : null
}

function readFighter(row: HTMLTableRowElement, own: string, key: Key): Fighter | null {
  const [, type = '', number] = /^weapons-row-(\d+)_(\d+)$/u.exec(row.id) ?? []
  const arms = row.querySelector('.weapons-group')
  const face = row.cells[0]
  if (!number || !arms || !face) return null
  const odd = oddIn(
    row,
    (control) =>
      !!control.closest('.weapon-entry-images') ||
      (!!control.closest('.weapons-actions') && control.matches(pressable)),
  )
  if (odd) return null
  const gauges = gaugesIn(row)
  const mounts = readMounts(arms, key, row.id)
  if (!gauges || !mounts) return null
  const picture = face.querySelector('img')
  return {
    key: key(row.id),
    kind: kinds[type] ?? 'unknown',
    own: own === `${type}:${number}`,
    name: titleOf(picture).name || picture?.title.trim() || '',
    state: wordsOf(face) || face.querySelector<HTMLElement>('.image_overlay')?.title.trim() || '',
    gauges,
    mounts,
    acts: actsIn(row.querySelector('.weapons-actions')),
    paint: picture && painterOf(picture),
  }
}

/** Whose gear stands in the side panel. It is the player's own on this page. */
function ownId(root: Element): string {
  const panel = root.querySelector('#cockpit_info_area')
  const worn = panel?.querySelector<HTMLElement>('[data-equipto]')?.dataset.equipto
  return worn ?? panel?.querySelector<HTMLElement>('[data-viewpoint]')?.dataset.viewpoint ?? ''
}

function readOverview(root: HTMLElement, main: HTMLElement, key: Key): Page | null {
  const own = ownId(root)
  const rows = Array.from(main.querySelectorAll('table tr')).filter(
    (row) => row instanceof HTMLTableRowElement && !row.closest('.weapons-group'),
  )
  const fighters: Fighter[] = []
  const loose: Element[] = Array.from(main.children).filter(
    (part) => !part.matches('h2') && !part.querySelector('tr[id^="weapons-row-"]'),
  )
  for (const row of rows) {
    if (!(row instanceof HTMLTableRowElement)) continue
    if (!row.id.startsWith('weapons-row-')) {
      if (!loose.some((part) => part.contains(row))) loose.push(row)
      continue
    }
    const fighter = concealed(row) ? null : readFighter(row, own, key)
    // Someone left out would look like someone without a weapon.
    if (!fighter) return null
    fighters.push(fighter)
  }
  const remarks = remarksIn(loose)
  const odd = oddIn(
    main,
    (control) =>
      !!control.closest('tr[id^="weapons-row-"]') || loose.some((part) => part.contains(control)),
  )
  if (odd) return null
  return fighters.length && remarks ? { page: 'overview', fighters, remarks } : null
}

export function bindWeapons(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .cockpit_layout')
  const root = roots[0]
  const main = root?.querySelector<HTMLElement>('.cockpit_main_data')
  if (!root || !main || roots.length > 1) return null
  const targeting = !!main.querySelector(groupForm)
  if (!targeting && !main.querySelector('tr[id^="weapons-row-"]')) return null
  const key = localKeys()
  // The page's answer to a form. One with a control in it keeps its own place.
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  const answers = () => !flash?.querySelector('a, button, input, select, form')
  const covered = answers() ? flash : null

  function read(): Reading | null {
    if (!root?.isConnected || !main?.isConnected || (covered && !answers())) return null
    const page = targeting ? readTargeting(main, key) : readOverview(root, main, key)
    return (
      page && {
        title: page.page === 'targeting' ? 'Weapons Targeting' : 'Weapons Overview',
        place: [],
        notice: noticeIn(covered),
        nav: readPageNav(root),
        ...page,
      }
    )
  }
  return { root, also: covered ? [covered] : [], read }
}
