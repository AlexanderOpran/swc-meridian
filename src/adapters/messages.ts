import {
  momentAt,
  momentOf,
  openingOf,
  splitPhrase,
  type Choice,
  type EventsModel,
  type Letter,
  type MailboxModel,
  type Occurrence,
  type Seek,
  type Tab,
} from '../features/messages/model'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, controlOf, fill, localKeys, wordsOf } from './controls'
import { pageLink, type PageLink, type PageMenu } from './page-nav'
import { lineOf, proseOf } from './prose'

// Verified with received messages and personal events. Sent messages, a history and the other event
// lists share the class names, and the page stays as it is where they differ.

const inert = 'script, style, template, noscript, map, input[type="hidden"], [data-meridian-owned]'
const live = 'a[href], button, input, select, textarea, .ui-ajax-call'

// Shared by all readings, so an open letter stays open when the screen is built again.
const keyOf = localKeys()

/** The game's clock to the minute. It only tells which day it is. */
function presentOf(page: Document): number | null {
  const [year = '', day = '', hour = '', minute = ''] = ['year', 'day', 'hour', 'minute'].map(
    (part) => wordsOf(page.querySelector('#clock' + part)),
  )
  return year && day ? momentAt(Number(year), Number(day), Number(hour), Number(minute)) : null
}

/**
 * Text beside the parts that an adapter knows. Null when it contains a control, because the screen
 * would hide it.
 */
function leftovers(parent: Element, known: (element: Element) => boolean): string[] | null {
  const notes: string[] = []
  for (const child of parent.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) notes.push(child.textContent ?? '')
    if (!(child instanceof Element) || child.matches(inert) || known(child)) continue
    if (concealed(child, parent)) continue
    if (child.matches(live) || child.querySelector(live)) return null
    notes.push(wordsOf(child))
  }
  return notes.map((note) => note.trim().replace(/\s+/gu, ' ')).filter(Boolean)
}

const linksIn = (root: Element | null, selector = 'a') =>
  Array.from(root?.querySelectorAll<HTMLAnchorElement>(selector) ?? [])

/** The label of “[Next Page]” or “Show More.” without brackets and full stop. */
const bare = (link: HTMLAnchorElement) => wordsOf(link).replace(/^\[\s*|\s*\]$|\.$/gu, '')

const modeOf = (search: string) => new URLSearchParams(search).get('mode') ?? ''

/** Reads the links to the three mailboxes. The page can hide this row and draw it as a picture. */
function readBoxes(root: Element): PageMenu[] {
  const { pathname, search } = root.ownerDocument.location
  return linksIn(root, ':scope > .messages-small-menu a[href]').flatMap((link) => {
    const entry = pageLink(link)
    if (!entry) return []
    const current = link.pathname === pathname && modeOf(link.search) === modeOf(search)
    return [{ label: entry.label, links: [{ ...entry, current }] }]
  })
}

function readLetter(bubble: HTMLElement): Letter | null {
  const head = bubble.querySelector(':scope > .messagedate')
  const content = bubble.querySelector(':scope > .messagecontentwrap > .messagecontent')
  const controls = bubble.querySelector(':scope > .messagecontrols')
  const [, time = '', says = '', name = ''] =
    /^(year\s.*?\d{1,2}:\d{2})\s*:\s*(message (?:from|to))\s+(.+)$/iu.exec(wordsOf(head)) ?? []
  if (!bubble.id || !head || !content || !controls || !name) return null
  const [, who = name, role = ''] = /^(.*\S)\s*\(([^()]+)\)$/u.exec(name) ?? []
  const sender = head.querySelector('a')
  const picture = bubble.querySelector<HTMLImageElement>(
    ':scope > .messagecontentwrap > .messageavatar img',
  )
  const ways: PageLink[] = []
  let reply: PageLink | null = null
  let remove: Letter['remove'] = null
  for (const link of linksIn(controls)) {
    const control = controlOf(link)
    const label = control?.label.toLowerCase()
    const way = pageLink(link)
    if (!control || !way) continue
    if (label === 'delete') remove = control
    else if (label === 'reply') reply = way
    else ways.push(way)
  }
  const prose = proseOf(content)
  return {
    ...prose,
    key: keyOf(bubble.id),
    time,
    at: momentOf(time),
    says,
    who,
    role,
    profile: (sender && pageLink(sender)?.href) ?? '',
    face: picture && painterOf(picture, true),
    opening: openingOf(prose.blocks),
    reply,
    remove,
    ways,
    reveal() {
      // 64 px keep the letter clear of the bar at the top of the window.
      const top = bubble.getBoundingClientRect().top + window.scrollY - 64
      window.scrollTo({ top, behavior: 'instant' })
    },
  }
}

function bindMailbox(root: HTMLElement): ScreenBinding | null {
  function read(): MailboxModel | null {
    const pane = root.querySelector(':scope > .messages-pane')
    const form = pane?.querySelector(':scope > form')
    if (!root.isConnected || !pane || !form) return null
    const isBubble = (element: Element) => element.matches('.messagebubble')
    const isNote = (element: Element) => element.matches('.messages-archive-note')
    const around = leftovers(pane, (element) => element === form)
    const inside = leftovers(form, (element) => isBubble(element) || isNote(element))
    const bubbles = Array.from(form.querySelectorAll<HTMLElement>('.messagebubble')).filter(
      (bubble) => !concealed(bubble, root),
    )
    const letters = bubbles.map(readLetter).filter((letter): letter is Letter => letter !== null)
    // Refuse the page instead of leaving out a letter that can't be read.
    if (!around || !inside || letters.length !== bubbles.length) return null
    const archive = form.querySelector('.messages-archive-note')
    const more = archive?.querySelector('a') ?? null
    const top = root.querySelector(':scope > .messages-top')
    return {
      title: 'Messages',
      place: [],
      notice: null,
      nav: readBoxes(root),
      kind: 'letters',
      now: presentOf(root.ownerDocument),
      letters,
      notes: [wordsOf(top?.querySelector('.messages-archive')), ...around, ...inside].filter(
        Boolean,
      ),
      span: wordsOf(archive).replace(wordsOf(more), '').trim(),
      older: more && pageLink(more, bare(more)),
    }
  }
  return { root, read }
}

/**
 * Finds the current tab by the heading, such as “Showing Personal Events (1 - 50)”. Some lists only
 * say “Showing Events”, so their address decides.
 */
function readTabs(menu: Element, showing: string): Tab[] | null {
  const here = modeOf(menu.ownerDocument.location.search)
  const tabs = linksIn(menu).map((link): Tab | null => {
    const entry = pageLink(link)
    const [, count = '', name = ''] = /^([\d,]+)\s+(\S.*)$/u.exec(entry?.label ?? '') ?? []
    if (!entry?.href || !name) return null
    return {
      name: name.replace(/\s+events$/iu, ''),
      label: name,
      count: Number(count.replaceAll(',', '')),
      href: entry.href,
      current: /^events$/iu.test(showing)
        ? here !== '' && modeOf(link.search) === here
        : name.toLowerCase() === showing.toLowerCase(),
    }
  })
  const known = tabs.filter((tab) => tab !== null)
  return known.length === tabs.length ? known : null
}

/** The pictures above a list of battles lead to its events and to its reports. */
function readForms(bar: Element): PageLink[] {
  const { pathname } = bar.ownerDocument.location
  const links = linksIn(bar, 'a[href]')
  const here = links.find((link) => link.pathname === pathname)
  const forms = links.flatMap((link) => {
    const form = pageLink(link, link.querySelector('img')?.title.trim())
    return form ? [{ ...form, current: link === here }] : []
  })
  return forms.length > 1 ? forms : []
}

/** The options are addresses. Their parameter tells what the list changes. */
function readChoice(select: HTMLSelectElement): Choice {
  const first = select.options[0]?.value ?? ''
  return {
    name: first.includes('intEventType=')
      ? 'Filter'
      : first.includes('dateRange=')
        ? 'Period'
        : 'List',
    options: Array.from(select.options, (option) => wordsOf(option).replace(/^-+\s*|\s*-+$/gu, '')),
    chosen: select.selectedIndex,
    pick(index) {
      const option = select.options[index]
      if (option) fill(select, option.value)
    },
  }
}

function readEvent(row: HTMLElement): Occurrence | null {
  const { eventid } = row.dataset
  const text = row.querySelector(':scope > .eventtext')
  const place = row.querySelector(':scope > .eventlocation')
  // The page shows one of two dates and hides the other. Both say the same.
  const date = row.querySelector(':scope > .eventdate')?.textContent?.trim() ?? ''
  const { phrase, words } = splitPhrase(text ? lineOf(text) : [])
  if (!eventid || !date || !words.length) return null
  const icon = row.querySelector<HTMLImageElement>(':scope > .eventicon img')
  const at = momentOf(date)
  return {
    key: keyOf('event ' + eventid),
    time: at === null ? date : (/\d{1,2}:\d{2}/u.exec(date)?.[0] ?? date),
    at,
    kind: icon?.title.trim() ?? '',
    icon: icon && painterOf(icon, true),
    phrase,
    words,
    place: place ? lineOf(place) : [],
  }
}

/** The last visit in minutes of game time. The links carry it in seconds. */
function seenIn(root: Element): number | null {
  const address = root.querySelector<HTMLOptionElement>('option[value*="lastRead="]')?.value ?? ''
  const seconds = Number(/[?&]lastRead=(\d+)/u.exec(address)?.[1] ?? 0)
  return seconds ? Math.floor(seconds / 60) : null
}

function readSeek(form: HTMLFormElement | null): Seek | null {
  const from = form?.querySelector<HTMLInputElement>('input[type="text"][name="min"]')
  const to = form?.querySelector<HTMLInputElement>('input[type="text"][name="max"]')
  const submit = form?.querySelector<HTMLInputElement>('input[type="submit"]')
  const go = submit && controlOf(submit, submit.value.replace(/!$/u, ''))
  if (!from || !to || !go) return null
  return {
    from: from.value,
    to: to.value,
    setFrom: (value) => fill(from, value),
    setTo: (value) => fill(to, value),
    go,
  }
}

function bindEvents(column: HTMLElement): ScreenBinding | null {
  const root = column.querySelector<HTMLElement>(':scope > #events_panel')
  const menu = column.querySelector<HTMLElement>(':scope > .horizontal-menu')
  const bar = Array.from(column.querySelectorAll<HTMLElement>(':scope > .tableheader')).find(
    (part) => part.querySelector('select.ui-url-jumplist'),
  )
  if (!root || !menu || !bar) return null
  const forms = Array.from(column.querySelectorAll<HTMLFormElement>(':scope > form'))
  const paging = forms.find((form) => form.querySelector('input[name="min"][type="text"]')) ?? null
  // The export has a small form of its own above the list.
  const exporting = forms.find((form) => form.matches('.js-download-dialog')) ?? null

  function read(): EventsModel | null {
    if (!root?.isConnected || !menu || !bar) return null
    const [, showing = '', first = '', last = ''] =
      /^showing\s+(.+?)(?:\s*\(\s*(\d+)\s*-\s*(\d+)\s*\))?$/iu.exec(
        Array.from(bar.children, wordsOf).find((words) => /^showing\s/iu.test(words)) ?? '',
      ) ?? []
    const tabs = readTabs(menu, showing)
    const rows = Array.from(root.querySelectorAll<HTMLElement>(':scope > .eventmsg')).filter(
      (row) => !concealed(row, root),
    )
    const events = rows.map(readEvent).filter((event) => event !== null)
    const notes = leftovers(root, (part) => part.matches('.eventheader, .eventmsg'))
    if (!showing || !tabs || !notes || events.length !== rows.length) return null
    return {
      title: 'Events',
      place: [],
      notice: null,
      kind: 'events',
      now: presentOf(root.ownerDocument),
      seen: seenIn(bar),
      tabs,
      forms: readForms(bar),
      choices: Array.from(
        bar.querySelectorAll<HTMLSelectElement>('select.ui-url-jumplist'),
        readChoice,
      ),
      range: first && last ? { from: Number(first), to: Number(last) } : null,
      events,
      notes,
      pages: linksIn(paging).flatMap((link) => pageLink(link, bare(link)) ?? []),
      seek: readSeek(paging),
    }
  }
  return { root, also: [menu, bar, paging, exporting].filter((part) => part !== null), read }
}

/**
 * Reads received messages and personal events. Refuses the page when a letter, an event or a
 * control beside them can't be read.
 */
export function bindMessages(column: HTMLElement): ScreenBinding | null {
  const mailboxes = column.querySelectorAll<HTMLElement>(':scope > .messages-panel')
  const mailbox = mailboxes.length === 1 ? mailboxes[0] : undefined
  return mailbox ? bindMailbox(mailbox) : bindEvents(column)
}
