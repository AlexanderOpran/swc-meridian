import type {
  Allegiance,
  CharacterModel,
  Experience,
  Paper,
  Points,
  Skill,
  SkillGroup,
  Writing,
} from '../features/character/model'
import type { Load } from '../features/screens/load'
import { listed } from '../features/screens/words'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import type { Figure } from '../settings/model'
import { controlOf, wordsOf } from './controls'
import { plainLink } from './navigation'
import { readLinkRow, type PageLink } from './page-nav'
import { factOf, linesOf, readMeter } from './swc'

// Not every line of the sheet is known. An unknown one is shown as the game wrote it.

const fields = 'input, select, textarea, button, form'
const named: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

/**
 * Decodes a tooltip. The game escapes tooltips twice, so entities and tags are still in the text.
 * Some sentences also lack the space between them.
 */
export function hintText(hint: string | null | undefined): string {
  return (hint ?? '')
    .replace(/&(?:#(\d{1,6})|([a-z]+));/giu, (whole: string, code?: string, name?: string) =>
      name ? (named[name.toLowerCase()] ?? whole) : String.fromCodePoint(Number(code)),
    )
    .replace(/<\/?[a-z][^<>]*>/giu, ' ')
    .replace(/(?<=\p{Ll}[.!?])(?=\p{Lu})/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

/** “Female Human” is a woman. Null for anything else than the game's two words. */
function figureOf(kind: string): Figure | null {
  const [word] = /^(?:fe)?male\b/iu.exec(kind) ?? []
  return word ? (word.toLowerCase() === 'male' ? 'man' : 'woman') : null
}

/** The number at the start of a text such as “3 SP (Assign)”. */
function leading(text: string): number | null {
  const [found] = /^\d[\d,]*(?![\d.])/u.exec(text) ?? []
  return found ? Number(found.replaceAll(',', '')) : null
}

/**
 * Reads one group of skills. Null when a row isn't a name and a number, or when the group has form
 * fields, because then it is another page.
 */
function readGroup(block: Element): SkillGroup | null {
  const name = wordsOf(block.querySelector('h2'))
  const rows = Array.from(block.querySelectorAll('tr'))
  const skills = rows.flatMap((row): Skill[] => {
    const [label, value] = row.cells
    const [skill, level] = [wordsOf(label), wordsOf(value)]
    return row.cells.length === 2 && skill && /^\d{1,4}$/u.test(level)
      ? [{ name: skill, level: Number(level), text: hintText(label?.dataset.overlibText) }]
      : []
  })
  const complete = skills.length > 0 && skills.length === rows.length
  return name && complete && !block.querySelector(fields) ? { name, skills } : null
}

function readHealth(cell: Element): Load | null {
  const bar = cell.querySelector('hp-bar3')
  const meter = readMeter(bar)
  if (meter) return { now: meter.value, max: meter.max }
  // The page draws the bar with a delay, but the numbers are in its attributes from the start.
  const now = parseFloat(bar?.getAttribute('hp') ?? '')
  const max = parseFloat(bar?.getAttribute('hp-max') ?? '')
  return Number.isFinite(now) && max > 0 ? { now, max } : null
}

function readExperience(cell: Element): Experience | null {
  const bars = Array.from(cell.querySelectorAll('coloured-status-bar3'))
  const meter = readMeter(bars.find((bar) => !bar.closest('hp-bar3')))
  if (!meter) return null
  const lines = meter.note.split('\n').map((line) => line.trim())
  const ahead = lines.find((line) => /\bto level \d+/iu.test(line))
  return {
    load: { now: meter.value, max: meter.max },
    text: ahead ?? meter.text,
    total: ahead ? (lines.find((line) => line !== ahead && line.includes('/')) ?? '') : '',
    next: /\bto level (\d+)/iu.exec(ahead ?? '')?.[1] ?? '',
  }
}

const hrefOf = (link: Element | null | undefined) =>
  link instanceof HTMLAnchorElement && plainLink(link) ? link.href : ''

function readFaction(cell: Element | undefined): Allegiance | null {
  const [name, ...lines] = linesOf(cell)
  if (!cell || !name) return null
  const picture = cell.querySelector('img')
  return {
    name,
    href: hrefOf(cell.querySelector('a')),
    emblem: picture && painterOf(picture, true),
    lines,
  }
}

function readWriting(item: Element): Writing {
  const title = item.querySelector('h2')
  const more = [
    ['pictures', 'img, svg, canvas, video, iframe, object, embed'],
    ['links', 'a'],
    ['fields', fields],
  ] as const
  return {
    title: wordsOf(title),
    lines: Array.from(item.children).flatMap((part) => (part === title ? [] : linesOf(part))),
    beyond: listed(
      more.flatMap(([name, selector]) => (item.querySelector(selector) ? [name] : [])),
    ),
  }
}

/**
 * Reads the row of links above the sheet. The two edit links are taken out, because the screen
 * shows them beside the portrait and the texts.
 */
function readMenu(menu: HTMLElement | null, portrait: boolean, writing: boolean) {
  const nav = readLinkRow(menu?.querySelectorAll('a') ?? [])
  const take = (mode: string, wanted: boolean): PageLink | null => {
    const index = nav.findIndex(({ links }) => links[0]?.href.includes('strMode=' + mode))
    return wanted && index >= 0 ? (nav.splice(index, 1)[0]?.links[0] ?? null) : null
  }
  // This link leads to the page it is on, so it is dropped.
  take('sheet', true)
  return { nav, editPortrait: take('avatar', portrait), editProfile: take('profile', writing) }
}

interface Sheet {
  readonly level: number
  readonly points: Points | null
  readonly papers: readonly Paper[]
  readonly notes: readonly string[]
  /** Links that the screen offers. The labels of the others go into `elsewhere`. */
  readonly used: ReadonlySet<Element>
}

function readSheet(lines: readonly string[], links: readonly HTMLElement[]): Sheet | null {
  const papers: Paper[] = []
  const notes: string[] = []
  const used = new Set<Element>()
  let level: number | null = null
  let points: Points | null = null
  for (const line of lines) {
    const { label, value } = factOf(line)
    if (!label) notes.push(line)
    else if (/^level$/iu.test(label)) level = leading(value)
    else if (/^skill points$/iu.test(label)) {
      const count = leading(value)
      const assign = links.find((link) => link.matches('[href*="strMode=distribute"]'))
      if (count === null) return null
      if (assign) used.add(assign)
      points = { count, assign: controlOf(assign, assign?.dataset.confirmButton) }
    } else {
      const link = links.find((entry) => wordsOf(entry) === value)
      const href = hrefOf(link)
      if (link && href) used.add(link)
      papers.push({ label, value, href })
    }
  }
  return level === null ? null : { level, points, papers, notes, used }
}

/**
 * Reads the Character page. Refuses it without a name, a level or
 * skills, and when the sheet has a form field.
 */
export function bindCharacter(column: HTMLElement): ScreenBinding | null {
  const tables = column.querySelectorAll<HTMLTableElement>(
    ':scope > .two-columns > .column-item > table.character',
  )
  const table = tables[0]
  const head = table?.parentElement
  const root = head?.parentElement
  const boards = Array.from(column.querySelectorAll<HTMLElement>(':scope > .two-columns')).filter(
    (block) => block !== root && block.querySelector(':scope > .skillBlock'),
  )
  const board = boards[0]
  if (!table || !head || !root || !board || tables.length > 1 || boards.length > 1) return null
  const menu = column.querySelector<HTMLElement>(':scope > .horizontal-menu')

  function read(): CharacterModel | null {
    if (!table?.isConnected || !head || !root || !board?.isConnected) return null
    const groups = Array.from(board.children).flatMap((block) => readGroup(block) ?? [])
    if (!groups.length || groups.length !== board.children.length || table.querySelector(fields))
      return null

    const cells = Array.from(table.rows).flatMap((row) => Array.from(row.cells))
    const life = cells.find((cell) => cell.querySelector('.hp_status, img.blockImage'))
    const facts = cells.find((cell) => linesOf(cell).some((line) => /^level\s*:/iu.test(line)))
    const name = wordsOf(head.querySelector('h2'))
    if (!name || !facts || life === facts) return null
    // The remaining cell of the first row is the faction.
    const side = Array.from(table.rows[0]?.cells ?? []).find(
      (cell) => cell !== life && cell !== facts,
    )

    const state = life?.querySelector('.hp_status')
    const condition = wordsOf(state)
    const kind = wordsOf(life?.querySelector('em'))
    const links = Array.from(table.querySelectorAll('a')).filter((link) => !side?.contains(link))
    const said = new Set([condition, kind, ...links.map((link) => wordsOf(link))])
    const lines = cells
      .filter((cell) => cell !== side)
      .flatMap((cell) => linesOf(cell).filter((line) => !said.has(line)))
    const sheet = readSheet(lines, links)
    if (!sheet) return null

    const { used, papers, ...rest } = sheet
    const picture = life?.querySelector('img') ?? null
    const texts = Array.from(root.children)
      .filter((item) => item !== head)
      .map(readWriting)
    const spare = papers.filter(({ label }) => /points$/iu.test(label))
    return {
      title: 'Character',
      place: [],
      notice: null,
      ...readMenu(menu, !!picture, texts.length > 0),
      ...rest,
      name,
      kind,
      figure: figureOf(kind),
      portrait: picture && painterOf(picture),
      faction: readFaction(side),
      papers: papers.filter((paper) => !spare.includes(paper)),
      spare,
      experience: readExperience(facts),
      health: readHealth(facts),
      condition: condition ? { text: condition, warning: !state?.matches('.hp_unharmed') } : null,
      groups,
      texts,
      elsewhere: links.flatMap((link) => (used.has(link) ? [] : controlOf(link)?.label || [])),
    }
  }
  return { root, also: menu ? [menu, board] : [board], read }
}
