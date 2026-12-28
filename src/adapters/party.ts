import type {
  Act,
  Check,
  Gauge,
  Mark,
  Member,
  Order,
  Orders,
  PartyModel,
  Section,
  Tactic,
} from '../features/party/model'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, controlOf, fill, localKeys, noticeIn, wordsOf, type Control } from './controls'
import { entityKind } from './entity-kind'
import { plainLink } from './navigation'
import { readPageNav } from './page-nav'
import { factOf, linesOf, readMeter } from './swc'

// Verified with one NPC in the party and nobody else around. The cards of other people have the
// same class without `in_my_party`.
const card = '.item_box_wrap.partyable_box'

const labelOf = (element: HTMLElement) =>
  (element instanceof HTMLInputElement ? element.value.trim() : '') || wordsOf(element)

/** Reads “My Party: 1 (11 Slot(s) Remaining)”. */
function readTitle(words: string) {
  const [, name = '', count, free] =
    /^([^:]+):\s*([\d,]+)\s*\(\s*([\d,]*\.?\d+)\s+slot(?:s|\(s\))?\s+remaining\s*\)$/iu.exec(
      words,
    ) ?? []
  if (!count || !free) return null
  const number = (text: string) => Number(text.replaceAll(',', ''))
  return { name: name.trim(), count: number(count), free: number(free) }
}

function readCheck(element: Element): Check | null {
  const box = element.querySelector<HTMLInputElement>('input[type="checkbox"][name="entity[]"]')
  const control = controlOf(box)
  return box && control
    ? { enabled: control.enabled, isOn: () => box.checked, press: control.press }
    : null
}

function readGauges(element: Element): Gauge[] {
  return Array.from(element.querySelectorAll('coloured-status-bar3')).flatMap((bar) => {
    const meter = readMeter(bar)
    const label = bar.getAttribute('tooltip-prefix')?.trim() ?? ''
    return meter && !concealed(bar) ? [{ label, meter }] : []
  })
}

/** Reads the icons in the corner of a card. Their tooltips are their only text. */
function readMarks(corner: Element | null): Mark[] {
  return Array.from(corner?.children ?? []).flatMap((element): Mark[] => {
    if (!(element instanceof HTMLElement) || element.matches('input') || concealed(element))
      return []
    const picture = element.matches('img') ? element : element.querySelector('img')
    const words =
      picture?.getAttribute('title')?.trim() ||
      picture?.getAttribute('alt')?.trim() ||
      wordsOf(element) ||
      element.title.trim()
    if (!words) return []
    const link = element instanceof HTMLAnchorElement && plainLink(element) ? element.href : ''
    const pressed = !link && element.matches('.ui-ajax-call, a, button, [onclick], .clickable')
    const note = element === picture ? '' : element.title.trim()
    return [{ words, note, href: link, control: pressed ? controlOf(element, words) : null }]
  })
}

/**
 * Reads the buttons at the foot of a card. The page puts them into links and listens on the links.
 */
function readActs(foot: Element | null): Act[] {
  const keys = foot?.querySelectorAll<HTMLElement>(
    'a, button, input[type="button"], input[type="submit"]',
  )
  return Array.from(keys ?? []).flatMap((element): Act[] => {
    if (element.parentElement?.closest('a, button')) return []
    const inner = element.querySelector<HTMLElement>('input[type="button"], button') ?? element
    const label = labelOf(inner)
    const control = controlOf(inner, label)
    if (!label || !control) return []
    const role = /^kick\b/iu.test(label) ? 'leave' : /^(?:add|invite)\b/iu.test(label) ? 'join' : ''
    const link = element instanceof HTMLAnchorElement && plainLink(element) ? element.href : ''
    return [
      {
        role: role || 'other',
        label,
        note: inner.title.trim() || element.title.trim(),
        href: link,
        control: link ? null : control,
      },
    ]
  })
}

function readTactic(root: Element): Tactic | null {
  const picker = root.querySelector<HTMLElement>('#partybox .positionTacticSelector')
  const control = controlOf(picker, picker?.dataset.overlibCaption?.trim())
  if (!picker || !control?.label) return null
  return {
    id: picker.dataset.tactic ?? '',
    note: picker.dataset.overlibText?.trim() ?? '',
    control,
  }
}

function readOrders(root: Element): Orders | null {
  const field = root.querySelector<HTMLSelectElement>('select[name="subaction"]')
  const button = root.querySelector<HTMLElement>('input[type="submit"][name="useaction"]')
  const send = button && controlOf(button, labelOf(button))
  if (!field || !send || concealed(field)) return null
  const list = Array.from(field.options).flatMap((option): Order[] => {
    const words = wordsOf(option)
    if (!option.value || !words) return []
    // “Party: Tactics - Focus Fire” goes into the group “Tactics”.
    const { label: heading, value } = factOf(words)
    const [, group = heading, label = value] = /^(\p{L}+) - (.+)$/u.exec(value) ?? []
    return [
      {
        value: option.value,
        group,
        label,
        effect: option.title.trim(),
        enabled: !option.disabled && !field.disabled,
      },
    ]
  })
  return list.length
    ? { list, current: () => field.value, choose: (value) => fill(field, value), send }
    : null
}

/** Maps the value of each filter option to its title. The cards carry the same values. */
function filterWords(root: Element, name: string): ReadonlyMap<string, string> {
  const boxes = root.querySelectorAll<HTMLInputElement>(
    `.ui-box-filter[data-filter="${name}"] label > input`,
  )
  return new Map(Array.from(boxes, (box) => [box.value, box.parentElement?.title.trim() ?? '']))
}

/** All elements between a heading and the next one. */
function contentOf(heading: Element): Element[] {
  const content: Element[] = []
  for (
    let next = heading.nextElementSibling;
    next && !next.matches('h2');
    next = next.nextElementSibling
  )
    content.push(next)
  return content
}

/**
 * Reads the Party page: the members, the people nearby and the orders. Refuses it when the card of
 * one person can't be read.
 */
export function bindParty(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .cockpit_layout')
  const root = roots[0]
  if (!root || roots.length > 1 || !root.querySelector('form #partybox')) return null
  const key = localKeys()
  // The game's answer to the last action. It stays on the page when it contains a control.
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  const answers = () => !flash?.querySelector('a, button, input, select, form')
  const covered = answers() ? flash : null

  function readMember(element: HTMLElement, sides: ReadonlyMap<string, string>): Member | null {
    const id = element.dataset.uid
    const words = element.querySelector('.desc_wrap')
    const title = words?.querySelector('strong')
    const name = wordsOf(title)
    if (!id || !name) return null
    const link = title?.querySelector('a')
    const picture = element.querySelector<HTMLElement>('.image_wrap')
    let slots: number | null = null
    let race = ''
    let owner = ''
    let job = ''
    const rest: string[] = []
    for (const line of [...linesOf(words).slice(1), ...linesOf(picture)]) {
      const { label, value } = factOf(line)
      const word = label.toLowerCase()
      if (word === 'slots' && /^\d*\.?\d+$/u.test(value)) slots = Number(value)
      else if (word === 'race') race ||= value
      else if (word === 'owner') owner ||= value
      else if (!label && /\bLvl\s+\d+$/iu.test(value)) job ||= value
      else rest.push(line)
    }
    return {
      key: key(id),
      name,
      href: link && plainLink(link) ? link.href : '',
      kind: entityKind(id),
      slots,
      job,
      race,
      owner,
      side: sides.get(element.dataset.filterIff ?? '') ?? '',
      rest,
      gauges: readGauges(element),
      marks: readMarks(element.querySelector('.check_wrap')),
      acts: readActs(element.querySelector('.action_wrap')),
      check: readCheck(element),
      paint: painterOf(picture?.querySelector('img') ?? null, true),
    }
  }

  function read(): PartyModel | null {
    if (!root?.isConnected || (covered && !answers())) return null
    const own = root.querySelector('#partybox')
    const form = own?.closest('form')
    const heading = own?.querySelector('h2')
    const toggle = heading?.querySelector<HTMLElement>('.ui-toggle-checkboxes')
    const title = readTitle(wordsOf(toggle ?? heading))
    if (!own || !form || !title) return null
    const sides = filterWords(form, 'iff')
    let whole = true
    const people = (cards: Iterable<HTMLElement>) =>
      Array.from(cards).flatMap((element) => {
        const member = readMember(element, sides)
        // Refuse the page instead of leaving someone out, because an order could still reach them.
        whole &&= !!member
        return member ? [member] : []
      })
    const members = people(own.querySelectorAll<HTMLElement>(card))

    const pending = new Set(form.querySelectorAll<HTMLElement>(card))
    for (const element of own.querySelectorAll<HTMLElement>(card)) pending.delete(element)
    const near: Section[] = []
    for (const head of form.querySelectorAll('h2')) {
      if (own.contains(head) || concealed(head)) continue
      const content = contentOf(head)
      if (content.some((part) => part.querySelector('[name="subaction"]'))) continue
      const cards = content.flatMap((part) =>
        part.matches(card) ? [part] : Array.from(part.querySelectorAll(card)),
      )
      const found = cards.filter((element) => element instanceof HTMLElement)
      for (const element of found) pending.delete(element)
      const all = head.querySelector<HTMLElement>('.ui-toggle-checkboxes')
      const unread =
        !found.length &&
        content.some(
          (part) => part.matches('table, ul') || part.querySelector('a, input, img, table'),
        )
      const section = {
        name: wordsOf(all ?? head),
        members: people(found),
        empty:
          found.length || unread
            ? ''
            : content
                .map((part) => wordsOf(part))
                .join(' ')
                .trim(),
        unread,
        all: controlOf(all),
      }
      if (found.length || unread || section.empty) near.push(section)
    }
    // Cards that are under no heading.
    if (pending.size)
      near.push({ name: '', members: people(pending), empty: '', unread: false, all: null })
    if (!whole) return null
    const all: Control | null = controlOf(toggle)
    return {
      title: 'Party',
      place: [],
      notice: noticeIn(covered),
      nav: readPageNav(root),
      ...title,
      members,
      all: all && { ...all, label: toggle?.title.trim() ?? '' },
      tactic: readTactic(root),
      near,
      orders: readOrders(form),
    }
  }
  return { root, also: covered ? [covered] : [], read }
}
