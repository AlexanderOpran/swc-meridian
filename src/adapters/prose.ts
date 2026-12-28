import type { Block, Line, Prose, Span, TextLink } from '../features/messages/model'
import { plainLink } from './navigation'

const silent =
  'script, style, template, noscript, input, select, textarea, button, [hidden], .hidden, [aria-hidden="true" i], [data-meridian-owned]'
const boundary =
  'p, div, center, blockquote, pre, table, thead, tbody, tfoot, caption, tr, td, th, ul, ol, li, dl, dt, dd, h1, h2, h3, h4, h5, h6, section, article, header, footer, figure, figcaption, fieldset, details, summary'
const heading = 'h1, h2, h3, h4, h5, h6'
const dressed =
  '[style], [bgcolor], [background], [color], [border], font, center, marquee, img, svg, picture, video, audio, iframe, object, embed'

/**
 * A link that another player wrote. Only a web address survives, and one that leaves the game names
 * its site. A link that does more than lead somewhere stays on the original page.
 */
function linkOf(link: HTMLAnchorElement): TextLink | null {
  if (plainLink(link)) return { href: link.href, target: '', away: '' }
  if (!link.hasAttribute('href') || link.onclick || link.matches('[onclick], [ping], [download]'))
    return null
  try {
    const page = link.ownerDocument.location
    const url = new URL(link.href, page.href)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
    return {
      href: url.href,
      target: link.target === '_blank' ? '_blank' : '',
      away: url.origin === page.origin ? '' : url.hostname.replace(/^www\./u, ''),
    }
  } catch {
    return null
  }
}

const unseen = (element: Element) =>
  element.matches(silent) || (element instanceof HTMLElement && element.style.display === 'none')

const endsOpen = (line: Line) => line.length > 0 && !line.at(-1)?.text.endsWith(' ')

/** A line without the space that the markup leaves at its end. */
function trimmed(line: readonly Span[]): Line {
  const last = line.at(-1)
  if (!last) return line
  const text = last.text.trimEnd()
  return text ? [...line.slice(0, -1), { ...last, text }] : trimmed(line.slice(0, -1))
}

/** Reads a text that the game or another player wrote. Only words and links leave the page. */
export function proseOf(root: Element): Prose {
  const blocks: Block[] = []
  let lines: Span[][] = [[]]
  let kind: 'text' | 'heading' | 'item' = 'text'

  function add(raw: string, strong: boolean, link: TextLink | null) {
    const line = lines.at(-1)
    if (!line) return
    const words = raw.replace(/\s+/gu, ' ')
    const text = endsOpen(line) ? words : words.trimStart()
    if (!text) return
    const last = line.at(-1)
    if (last && last.strong === strong && last.link === link)
      line[line.length - 1] = { ...last, text: last.text + text }
    else line.push({ text, strong, link })
  }
  /** Ends a paragraph. One short line in bold is a heading by its looks. */
  function close() {
    const own = lines.map(trimmed).filter((line) => line.length)
    lines = [[]]
    const [first] = own
    if (!first) return
    const bold =
      own.length === 1 &&
      first.every((span) => span.strong && !span.link) &&
      first.reduce((sum, span) => sum + span.text.length, 0) <= 80
    blocks.push({ kind: kind === 'text' && bold ? 'heading' : kind, lines: own })
  }
  /** One break starts a line, and the second one a paragraph. */
  function turn() {
    if (lines.at(-1)?.length) lines.push([])
    else close()
  }
  function walk(element: Element, strong: boolean, link: TextLink | null) {
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) add(child.textContent ?? '', strong, link)
      if (!(child instanceof Element) || unseen(child)) continue
      if (child.tagName === 'BR') turn()
      else if (child.tagName === 'HR') {
        close()
        if (blocks.length && blocks.at(-1)?.kind !== 'rule') blocks.push({ kind: 'rule' })
      } else {
        const own = child instanceof HTMLAnchorElement ? (linkOf(child) ?? link) : link
        const bold = strong || child.matches('b, strong')
        if (!child.matches(boundary)) {
          walk(child, bold, own)
          continue
        }
        close()
        const outer = kind
        if (child.matches(heading)) kind = 'heading'
        else if (child.tagName === 'LI') kind = 'item'
        walk(child, bold, own)
        close()
        kind = outer
      }
    }
  }
  walk(root, false, null)
  close()
  while (blocks.at(-1)?.kind === 'rule') blocks.pop()
  return {
    blocks,
    pictures: root.querySelectorAll('img').length,
    decorated: !!root.querySelector(dressed),
  }
}

/** A text that belongs on one line. */
export function lineOf(root: Element): Line {
  const line: Span[] = []
  for (const block of proseOf(root).blocks) {
    if (block.kind === 'rule') continue
    for (const words of block.lines) {
      if (line.length) line.push({ text: ' ', strong: false, link: null })
      line.push(...words)
    }
  }
  return line
}
