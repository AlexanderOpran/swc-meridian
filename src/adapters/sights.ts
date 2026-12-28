import type {
  Action,
  Fact,
  Mark,
  Sight,
  SightGroup,
  SightList,
  Spot,
  Stance,
} from '../features/location/model'
import { painterOf } from '../integration/paint'
import { concealed, wordsOf } from './controls'
import { plainLink, safeDestination } from './navigation'
import { factOf, readMeter } from './swc'

export const keys = 'a, button, input[type="button"], input[type="submit"]'

export const labelOf = (element: Element) =>
  (element.matches('input')
    ? element
    : element.querySelector('input[type="button"], input[type="submit"]')
  )
    ?.getAttribute('value')
    ?.trim() || wordsOf(element)

const isKey = (element: Element) =>
  element.matches('input, button') || !!element.querySelector('input, button')

/**
 * Clicks the control inside an element. The page folds lists and panels away and their controls
 * still work, so only what is hidden inside `within` counts as hidden.
 */
export function pressOf(element: HTMLElement, within: Element) {
  // A real click lands on the innermost element, and the page listens on the ones around it.
  const target = element.querySelector<HTMLElement>('input, button') ?? element
  const enabled = () =>
    target.isConnected &&
    !target.matches(':disabled') &&
    !element.matches('[aria-disabled="true" i]') &&
    !concealed(element, within)
  return {
    enabled: enabled(),
    press: () => {
      if (enabled()) target.click()
    },
  }
}

/** Splits a cell at its breaks. The row can be folded away, so visibility isn't checked. */
function linesIn(cell: Element): string[] {
  const lines = ['']
  for (const node of cell.childNodes) {
    if (node instanceof Element) {
      if (node.tagName === 'BR') lines.push('')
      else if (!node.tagName.endsWith('-BAR3') && !node.matches('button'))
        lines.push(lines.pop() + wordsOf(node))
    } else if (node.nodeType === Node.TEXT_NODE) lines.push(lines.pop() + (node.textContent ?? ''))
  }
  return lines.map((line) => line.trim().replace(/\s+/gu, ' ')).filter(Boolean)
}

function stanceOf(label: string): Stance {
  const word = /^\p{L}+/u.exec(label)?.[0].toLowerCase()
  return word === 'friend' || word === 'enemy' || word === 'neutral' ? word : 'other'
}

function markOf(image: HTMLElement | null): Mark | null {
  const label = image?.title.trim()
  if (!label) return null
  return {
    label,
    stance: stanceOf(label),
    shade: /:\s*(\p{L}+)/u.exec(label)?.[1]?.toLowerCase() ?? '',
  }
}

/** The square that the game highlights on its map while the pointer is over this row. */
function spotOf(row: Element): Spot | null {
  const [, x, y] = /^\[\[(\d+),\s*(\d+)/u.exec(row.getAttribute('data-pos') ?? '') ?? []
  return x === undefined || y === undefined ? null : { x: Number(x), y: Number(y) }
}

/** Reads the people and things in view. Room Travel and the Scanner share this markup. */
export function sightsOf(key: (name: string) => number) {
  function readAction(element: HTMLElement, within: Element): Action | null {
    const label = labelOf(element)
    if (!label || concealed(element, within)) return null
    const action = {
      key: key('action ' + label),
      label,
      note: element.title.trim(),
      grave: /^kick\b/iu.test(label),
    }
    if (element instanceof HTMLAnchorElement && element.hasAttribute('href')) {
      if (!safeDestination(element)) return null
      // A link that asks first is clicked on the original, so the game still asks.
      if (plainLink(element))
        return { ...action, href: element.href, enabled: true, press: () => undefined }
    }
    return { ...action, href: '', ...pressOf(element, within) }
  }

  /** The game draws its buttons as inputs and wraps a link around those that lead somewhere. */
  const actionsIn = (within: Element) =>
    Array.from(within.querySelectorAll<HTMLElement>(keys))
      .filter((element) => !element.parentElement?.closest('a'))
      .filter((element) => !!labelOf(element) && isKey(element))
      .flatMap((element) => readAction(element, within) ?? [])

  function readSight(row: Element, within: string, index: number): Sight | null {
    // A folded row holds its details in a nested table.
    const card = row.querySelector('table')
    const title = card?.querySelector('th')
    if (!card || !title) return null
    const icons = title.querySelector('.icons-topright')
    const name = Array.from(title.childNodes, (node) =>
      node instanceof Element ? (node === icons ? '' : wordsOf(node)) : (node.textContent ?? ''),
    )
      .join('')
      .trim()
      .replace(/\s+/gu, ' ')
    if (!name) return null
    const link = title.querySelector<HTMLAnchorElement>(':scope > a[href]')
    const flag = title.querySelector<HTMLElement>('.iffWrap')
    const cells = Array.from(card.querySelectorAll<HTMLElement>(':scope > tbody > tr > td'))
    const art = card.querySelector<HTMLImageElement>('td img.blockImage')
    const facts: Fact[] = []
    const kind: string[] = []
    for (const cell of cells)
      for (const line of linesIn(cell)) {
        const { label, value } = factOf(line)
        const source = Array.from(cell.querySelectorAll('a')).find(
          (each) => wordsOf(each) === value && plainLink(each),
        )
        if (label) facts.push({ label, value, href: source?.href ?? '' })
        // The group already shows the coordinates, so they are dropped here.
        else kind.push(value.replace(/\s+at \(\d+, \d+\)$/u, ''))
      }
    // The other icons beside the name have no text except their tooltip.
    for (const icon of icons?.querySelectorAll('img[title]') ?? [])
      if (!flag?.contains(icon)) kind.push(icon.getAttribute('title')?.trim() ?? '')
    const id = flag?.dataset.entityuid ?? `${name} ${index}`
    return {
      key: key(`sight ${within} ${id}`),
      name,
      href: link && plainLink(link) ? link.href : '',
      paint: art && painterOf(art, true),
      mark: markOf(title.querySelector<HTMLElement>('.iffIcon')),
      marks: Array.from(flag?.querySelectorAll<HTMLElement>('.changeIFF') ?? []).flatMap(
        (choice) => {
          const mark = markOf(choice)
          return mark ? [{ ...mark, press: () => choice.click() }] : []
        },
      ),
      kind: kind.filter(Boolean).join(', '),
      facts,
      meters: Array.from(row.querySelectorAll('coloured-status-bar3')).flatMap((bar) => {
        const meter = readMeter(bar)
        return meter ? [{ ...meter, label: bar.getAttribute('tooltip-prefix')?.trim() ?? '' }] : []
      }),
      actions: cells
        .filter((cell) => !cell.contains(art))
        .flatMap(actionsIn)
        // “Kick” comes last.
        .toSorted((a, b) => Number(a.grave) - Number(b.grave)),
    }
  }

  function lists(summary: Element | null | undefined): SightList[] {
    const found: { key: number; title: string; notes: string[]; groups: SightGroup[] }[] = []
    const last = (title = '') => {
      const list = found.at(-1) ?? { key: key('list ' + title), title, notes: [], groups: [] }
      if (!found.length) found.push(list)
      return list
    }
    for (const part of summary?.children ?? []) {
      // Combat reports are links, not something in view.
      if (part.matches('.combat_reports')) continue
      if (!(part instanceof HTMLTableElement)) {
        const text = wordsOf(part)
        if (text && part.matches('.tableheader'))
          found.push({ key: key('list ' + text), title: text, notes: [], groups: [] })
        else if (text) last().notes.push(text)
        continue
      }
      const list = last()
      const groups: (Pick<SightGroup, 'name' | 'count' | 'at' | 'unread'> & {
        sights: Sight[]
        unread: number
      })[] = []
      const current = () => {
        const group = groups.at(-1) ?? { name: '', count: '', at: null, sights: [], unread: 0 }
        if (!groups.length) groups.push(group)
        return group
      }
      for (const row of Array.from(part.tBodies).flatMap((body) => Array.from(body.rows))) {
        if (row.matches('.visionSummaryHeader')) {
          const text = wordsOf(row.querySelector('th'))
          const [, name = text, count = ''] = /^(.*\S)\s*\(([^()]*)\)$/u.exec(text) ?? []
          groups.push({ name, count, at: spotOf(row), sights: [], unread: text ? 0 : 1 })
          continue
        }
        const group = current()
        const sight = row.matches('.visionSummary')
          ? readSight(row, `${list.title} ${groups.length}`, group.sights.length)
          : null
        if (sight) group.sights.push(sight)
        else group.unread++
      }
      for (const { name, count, at, sights, unread } of groups) {
        const id = key(`group ${list.title} ${list.groups.length}`)
        list.groups.push({ key: id, name, count, at, sights, unread })
      }
    }
    // A heading without content doesn't prove that nobody is there, so it is left out.
    return found.filter(({ notes, groups }) => notes.length || groups.length)
  }

  return { readAction, actionsIn, lists }
}
