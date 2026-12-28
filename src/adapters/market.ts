import type { Category, Goods, MarketModel, Standing } from '../features/market/model'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, controlOf, localKeys, wordsOf } from './controls'
import { plainLink, safeDestination } from './navigation'
import { readLinkRow } from './page-nav'
import { factOf, isBlank, linesOf } from './swc'

// A list has one table per type, and the column beside it holds the totals, a warning and the
// current bids. Unverified: single offers, a list with bids in it and the page inside a market.

const controls = 'form, input, select, textarea, button, iframe, object'
const matter = `a, img, table, ${controls}`

function only<T extends Element>(matches: Iterable<T>): T | null {
  const [first, ...others] = matches
  return first && !others.length ? first : null
}

const count = (digits = '') => (digits ? Number(digits.replaceAll(',', '')) : null)
/** Drops the small arrow that the game puts in front of its lines. */
const plain = (line: string) => line.replace(/^[^\p{L}\p{N}]+/u, '')
const bare = (element: Element) =>
  concealed(element) || (!wordsOf(element) && !element.querySelector(matter))

/** True when only empty layout surrounds these parts, so the screen drops no content. */
function nothingBut(root: Element, parts: readonly Element[]): boolean {
  return Array.from(root.childNodes).every((node) => {
    if (!(node instanceof Element))
      return node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()
    if (parts.includes(node)) return true
    return parts.some((part) => node.contains(part)) ? nothingBut(node, parts) : bare(node)
  })
}

const parameter = (href: string, name: string) => new URL(href).searchParams.get(name)

/**
 * Reads a link such as “/rules/?Medical_Items&ID=4”. The chapter is the game's own name for this
 * kind of goods.
 */
function readChapter(cell: Element): { kind: string; rules: string } {
  const link = Array.from(cell.querySelectorAll<HTMLAnchorElement>('a[href]')).find(
    (entry) => safeDestination(entry) && entry.pathname === '/rules/',
  )
  const chapter = /^\?(\p{L}[\p{L}\d_-]*)(?:[&=]|$)/u.exec(link?.search ?? '')?.[1] ?? ''
  return link && chapter
    ? { kind: chapter.replaceAll('_', ' '), rules: link.href }
    : { kind: '', rules: '' }
}

interface Hall {
  categories: Category[]
  standing: Standing | null
  links: HTMLAnchorElement[]
  more: boolean
}

/** Reads the totals by kind and whether the player can bid here. */
function readHall(block: Element, heading: Element): Hall {
  const warning = block.querySelector('.warning')
  const warned = warning && !concealed(warning) ? linesOf(warning) : []
  const anchors = Array.from(block.querySelectorAll<HTMLAnchorElement>('a'))
  const labels = new Map(anchors.map((link) => [wordsOf(link), link]))
  const categories: Hall['categories'] = []
  // A name can follow the heading, such as that of the market the player is in.
  const [, here = ''] = /^galactic market\P{L}*(.*)$/iu.exec(wordsOf(heading)) ?? []
  const notes = [...warned, ...(here ? [here] : [])]
  for (const line of linesOf(block).slice(linesOf(heading).length)) {
    const text = plain(line)
    const [, name = '', digits] = /^(.+?)\s*\(([\d,]+) listed\)$/iu.exec(text) ?? []
    const link = labels.get(name)
    const listed = count(digits)
    if (link && listed !== null && plainLink(link)) {
      categories.push({ name, href: link.href, listed })
      labels.delete(name)
    } else if (!labels.has(text) && !warned.includes(line)) notes.push(line)
  }
  const [text = '', ...terms] = notes
  const links = Array.from(labels.values())
  return {
    categories,
    standing: text ? { text, terms: terms.join(' '), warning: warned.length > 0 } : null,
    links: links.filter(plainLink),
    more: !!block.querySelector(controls) || !links.every(plainLink),
  }
}

/**
 * Reads the market's list of goods by type. Refuses it when an entry can't be read or when anything
 * unknown surrounds the list.
 */
export function bindMarket(column: HTMLElement): ScreenBinding | null {
  const menu = only(column.querySelectorAll<HTMLElement>(':scope > .horizontal-menu'))
  const root = only(column.querySelectorAll<HTMLElement>(':scope > table'))
  if (!menu || !root) return null
  const key = localKeys()

  function readGoods(box: Element): Goods | null {
    const table = only(box.querySelectorAll<HTMLTableElement>('table'))
    const cells = Array.from(table?.rows.length === 1 ? (table.rows[0]?.cells ?? []) : [])
    const [frame, facts] = cells
    if (!frame || !facts || cells.length !== 2 || box.querySelector(controls)) return null
    const name = wordsOf(facts.querySelector('strong'))
    const link = only(facts.querySelectorAll('a'))
    if (!name || !link || !plainLink(link) || !parameter(link.href, 'type_id')) return null
    const lines = linesOf(facts).map(plain)
    const number = lines.find((line) => factOf(line).label === 'Number Listed') ?? ''
    const listed = count(/^[\d,]+$/u.exec(factOf(number).value)?.[0])
    if (listed === null) return null
    const large = frame.querySelector<HTMLAnchorElement>('a[href][rel~="lightbox"]')
    return {
      key: key(link.search),
      name,
      ...readChapter(frame),
      listed,
      rest: lines.filter((line) => ![name, number, wordsOf(link)].includes(line)),
      href: link.href,
      paint: painterOf(frame.querySelector('img'), true),
      enlarge: large && !/noimage/iu.test(large.href) ? controlOf(large, name) : null,
    }
  }

  /** Null as soon as one entry can't be read, so none goes missing unnoticed. */
  function readList(list: Element, heading: Element) {
    const goods: Goods[] = []
    const words: string[] = []
    for (const node of list.childNodes) {
      if (node === heading) continue
      if (!(node instanceof Element)) {
        const text = node.nodeType === Node.TEXT_NODE ? (node.textContent?.trim() ?? '') : ''
        if (text) words.push(text.replaceAll(/\s+/gu, ' '))
      } else if (!bare(node)) {
        if (!node.querySelector(matter) && !node.matches(matter)) words.push(...linesOf(node))
        else {
          const entry = readGoods(node)
          if (!entry) return null
          goods.push(entry)
        }
      }
    }
    return { goods, words }
  }

  function read(): MarketModel | null {
    if (!menu || !root?.isConnected) return null
    const heading = only(root.querySelectorAll('h2'))
    const title = /^(.+?) Listed on the Market$/iu.exec(wordsOf(heading))?.[1]
    const list = heading?.parentElement
    const blocks = Array.from(root.querySelectorAll('td.tableheader'), (block) => ({
      block,
      head: block.querySelector('h3'),
    }))
    const hall = blocks.find(({ head }) => /^galactic market\b/iu.test(wordsOf(head)))
    const side = hall?.block.closest('table')?.parentElement
    if (!title || !list || !hall?.head || !side || side.contains(list)) return null
    if (!nothingBut(root, [list, side])) return null

    const listing = readList(list, heading)
    const { categories, standing, links, more } = readHall(hall.block, hall.head)
    if (!listing || !categories.length) return null
    const { goods, words } = listing
    const row = Array.from(menu.querySelectorAll('a')).filter(
      (link) => !categories.some(({ name }) => name === wordsOf(link)),
    )
    for (const link of row.filter(plainLink))
      if (parameter(link.href, 'entity_type') === null) links.push(link)
      else categories.push({ name: wordsOf(link), href: link.href, listed: null })
    const entity = goods[0] && parameter(goods[0].href, 'entity_type')
    const current =
      categories.find(({ name }) => name === title) ??
      categories.find(({ href }) => !!entity && parameter(href, 'entity_type') === entity)
    // Accept an empty list only when the page counts nothing or says so.
    if (!goods.length && current?.listed !== 0 && !words.length) return null

    const box = side.querySelector('#character_bids')
    const bidding = box?.closest('td.tableheader')
    const label = bidding?.querySelector('h3')
    const known = [hall.block, ...(box && label ? [box, label] : [])]
    return {
      title: 'Market',
      place: [],
      notice: null,
      nav: readLinkRow(links),
      heading: title,
      categories,
      current: current?.name ?? '',
      goods,
      words,
      standing,
      bids: !!box && (!isBlank(wordsOf(box)) || !!box.querySelector(matter)),
      more: more || !row.every(plainLink) || !nothingBut(side, known),
    }
  }
  return { root, also: [menu], read }
}
