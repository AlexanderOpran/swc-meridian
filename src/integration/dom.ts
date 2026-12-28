import { icons, type IconName } from '../ui/icons'

const svgNamespace = 'http://www.w3.org/2000/svg'

// The game sometimes copies its rows. A copy has our marks but none of our listeners. This set
// tells such a copy from an original row that was only moved.
const originals = new WeakSet<Element>()
const annotations = ['aria-label', 'role', 'title'] as const
const marks = new Set([
  'owned',
  'item',
  'inspecting',
  'sighted',
  'filtered',
  'match',
  'browsing',
  'searching',
  'recall',
  'held',
  // Grid positions in the layout by location
  'column',
  'columns',
  'row',
  'span',
  'width',
  'order',
])
let markedSelector = ''

function discardCopy(element: Element) {
  if (originals.has(element)) return
  if (element.hasAttribute('data-meridian-owned')) {
    element.remove()
    return
  }
  for (const name of annotations) {
    const supplied = element.getAttribute('data-meridian-added-' + name)
    if (supplied !== null && supplied === element.getAttribute(name)) element.removeAttribute(name)
  }
  for (const name of marks) element.removeAttribute('data-meridian-' + name)
}

export function discardCopies(records: MutationRecord[]) {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (!(node instanceof Element) || originals.has(node)) continue
      markedSelector ||= Array.from(marks, (name) => '[data-meridian-' + name + ']').join(',')
      if (node.matches(markedSelector)) discardCopy(node)
      node.querySelectorAll(markedSelector).forEach(discardCopy)
    }
  }
}

export function symbol(name: IconName, size = 18): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, 'svg')
  const path = document.createElementNS(svgNamespace, 'path')
  path.setAttribute('d', icons[name])
  svg.append(path)
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.75')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('data-meridian-owned', '')
  originals.add(svg)
  return svg
}

/**
 * Records every change to the game's page and undoes them in reverse order. An attribute that the
 * game has changed in the meantime keeps its new value.
 */
export class Changes {
  private readonly rollback: (() => void)[] = []
  readonly abort = new AbortController()

  mark(element: Element, attribute: string, value = '') {
    originals.add(element)
    if (!marks.has(attribute)) {
      marks.add(attribute)
      markedSelector = ''
    }
    this.attribute(element, `data-meridian-${attribute}`, value)
  }

  supply(element: Element, name: (typeof annotations)[number], value: string) {
    if (element.hasAttribute(name)) return
    this.mark(element, 'added-' + name, value)
    this.attribute(element, name, value)
  }

  attribute(element: Element, name: string, value: string) {
    const previous = element.getAttribute(name)
    element.setAttribute(name, value)
    this.rollback.push(() => {
      if (element.getAttribute(name) !== value) return
      if (previous === null) element.removeAttribute(name)
      else element.setAttribute(name, previous)
    })
  }

  own<T extends Element>(element: T): T {
    originals.add(element)
    element.setAttribute('data-meridian-owned', '')
    this.rollback.push(() => element.remove())
    return element
  }

  close() {
    this.abort.abort()
    for (const restore of this.rollback.reverse()) restore()
    this.rollback.length = 0
  }
}

export interface Surface {
  host: HTMLElement
  container: HTMLElement
}

export interface ReturnPoint {
  opener: HTMLElement | null
  top: number
  left: number
  offset: number | undefined
  viewport: number
}

export function rememberPosition(opener: HTMLElement | null): ReturnPoint {
  return {
    opener,
    top: window.scrollY,
    left: window.scrollX,
    offset: opener?.getBoundingClientRect().top,
    viewport: window.innerWidth,
  }
}

/** Goes back to the old scroll position, or to the control if the layout has changed. */
export function restorePosition(saved: ReturnPoint, target: HTMLElement | null) {
  target?.focus({ preventScroll: true })
  const page = document.scrollingElement ?? document.documentElement
  const limit = page.scrollHeight - page.clientHeight
  const reflow = saved.top > limit || saved.viewport !== window.innerWidth
  let top = saved.top
  if (reflow && target && target === saved.opener && saved.offset !== undefined) {
    const rect = target.getBoundingClientRect()
    if (rect.height > 0) {
      // Leave room for the focus outline and fractional scrolling at browser zoom.
      const gap = 6
      const offset = Math.max(gap, Math.min(saved.offset, window.innerHeight - rect.height - gap))
      top = rect.top + window.scrollY - offset
    }
  }
  window.scrollTo({ top, left: saved.left, behavior: 'instant' })
}

/**
 * Keeps the row that the player is reading at the same height while Meridian mounts or leaves.
 * The browser's own scroll anchoring fails here, because the page is very short for a moment.
 */
export function holdView(): () => void {
  const { scrollX: left, scrollY: top } = window
  if (!top) return () => {}
  let landmark: { row: HTMLElement; offset: number } | undefined
  for (const row of document.querySelectorAll<HTMLElement>('tr.inventory_entity_row')) {
    const box = row.getBoundingClientRect()
    if (!box.height || box.bottom <= 0 || box.top >= innerHeight) continue
    const better =
      !landmark ||
      (landmark.offset < 0 ? box.top > landmark.offset : box.top >= 0 && box.top < landmark.offset)
    if (better) landmark = { row, offset: box.top }
  }
  return () => {
    const now = landmark?.row.getBoundingClientRect()
    window.scrollTo({
      left,
      top: now?.height && landmark ? window.scrollY + now.top - landmark.offset : top,
      behavior: 'instant',
    })
  }
}

/** Longer than any animation that plays once. */
const freshFor = 600

/**
 * A page that has just arrived is complete at once. Its parts animate only when the player does
 * something, so every animation that would start now begins at its end.
 */
export function startStill(host: HTMLElement) {
  host.setAttribute('data-meridian-fresh', '')
  setTimeout(() => host.removeAttribute('data-meridian-fresh'), freshFor)
}

export function createSurface(tag: string, css: string): Surface {
  const host = document.createElement(tag)
  const root = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  const style = document.createElement('style')
  style.textContent = css
  root.append(style, container)
  startStill(host)
  return { host, container }
}
