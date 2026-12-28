export interface Notice {
  readonly text: string
  readonly warning: boolean
}

/** A control of the game's page. `press` clicks the original exactly once. */
export interface Control {
  readonly label: string
  readonly enabled: boolean
  readonly press: () => void
}

const silent =
  'script, style, template, noscript, [hidden], .hidden, [aria-hidden="true" i], [data-meridian-owned]'

/**
 * True when the game hides the element or one of its ancestors, up to `within`. The original page
 * that Meridian itself covers doesn't count as hidden.
 */
export function concealed(element: Element, within?: Element): boolean {
  const view = element.ownerDocument.defaultView
  for (
    let at: Element | null = element;
    at && at !== within && !at.hasAttribute('data-meridian-behind');
    at = at.parentElement
  ) {
    if (at.matches('[hidden], .hidden')) return true
    if (view?.getComputedStyle(at).display === 'none') return true
  }
  return false
}

/** Reads the game's messages at the top of a page. One red message makes the notice a warning. */
export function noticeIn(area: Element | null | undefined): Notice | null {
  const answers = Array.from(area?.querySelectorAll('.flash-msg') ?? []).filter(
    (answer) => !answer.closest('noscript') && wordsOf(answer),
  )
  if (!answers.length) return null
  return {
    text: answers.map(wordsOf).join(' '),
    warning: answers.some((answer) => answer.matches('.flash-red')),
  }
}

type Find = <T extends HTMLElement = HTMLElement>(root: Element, name: string) => T | null
type FindAll = <T extends HTMLElement = HTMLElement>(root: Element, name: string) => T[]

/** Finds visible elements with the class `prefix-name`, for pages that prefix their class names. */
export function partsOf(prefix: string): {
  part: Find
  parts: FindAll
  words: (root: Element, name: string) => string
} {
  const all: FindAll = <T extends HTMLElement>(root: Element, name: string) =>
    Array.from(root.querySelectorAll<T>(`:scope .${prefix}-${name}`))
  const part: Find = <T extends HTMLElement>(root: Element, name: string) =>
    all<T>(root, name).find((element) => !concealed(element, root)) ?? null
  return {
    part,
    parts: (root, name) => all<never>(root, name).filter((element) => !concealed(element, root)),
    words: (root, name) => wordsOf(part(root, name)),
  }
}

/**
 * The fields and buttons of a form that a screen has to account for. A field that CSS hides is
 * included, because the form still sends it.
 */
export function controlsIn(form: HTMLFormElement): Element[] {
  return Array.from(form.elements).filter(
    (element) =>
      !(element instanceof HTMLInputElement && element.type === 'hidden') &&
      !(element instanceof HTMLButtonElement && concealed(element)),
  )
}

/** The visible text of an element, without scripts, hidden parts and Meridian's own nodes. */
export function wordsOf(element: Element | null | undefined): string {
  if (!element || element.matches(silent)) return ''
  let words = ''
  for (const child of element.childNodes) {
    if (child instanceof Element) {
      words += child.tagName === 'BR' ? ' ' : wordsOf(child)
    } else if (child.nodeType === Node.TEXT_NODE) words += child.textContent ?? ''
  }
  return words.trim().replace(/\s+/gu, ' ')
}

const unavailable = (element: HTMLElement) =>
  !element.isConnected ||
  element.matches(':disabled, [aria-disabled="true" i]') ||
  concealed(element)

/** Wraps an element of the page as a control. Null when the game hides it. */
export function controlOf(element: HTMLElement | null | undefined, label = ''): Control | null {
  if (!element || concealed(element)) return null
  return {
    label: label || element.getAttribute('aria-label') || wordsOf(element),
    enabled: !unavailable(element),
    press() {
      if (!unavailable(element)) element.click()
    },
  }
}

/** Sets the value of a field and fires each event once, so the page's own listeners run. */
export function fill(
  field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
  events: readonly ('input' | 'change')[] = ['input', 'change'],
): void {
  if (!field.isConnected || field.matches(':disabled, [readonly]')) return
  field.value = value
  for (const event of events) field.dispatchEvent(new Event(event, { bubbles: true }))
}

export function noticeOf(element: Element | null | undefined): Notice | null {
  const text = wordsOf(element)
  return text ? { text, warning: !!element?.matches('.warning, [role="alert"]') } : null
}

/** Splits a location such as “Planet, City, Room” into its names, from the outermost inward. */
export function placeChain(element: Element | null | undefined): string[] {
  return wordsOf(element)
    .split(/\s*[,›»/]\s*/u)
    .filter(Boolean)
}

/**
 * Gives each game id a small number of its own, so no game id leaves the adapter. The same id keeps
 * its number between reads.
 */
export function localKeys(): (id: string) => number {
  const known = new Map<string, number>()
  return (id) => {
    const key = known.get(id) ?? known.size + 1
    known.set(id, key)
    return key
  }
}

const scales: Readonly<Record<string, number>> = {
  kg: 1,
  g: 0.001,
  t: 1000,
  m3: 1,
  'm³': 1,
  l: 0.001,
}

/** Converts “1.2 kg”, “1,200 t” or “90 L” to kilograms or cubic meters. */
export function measure(text: string): number | null {
  const match = /(-?[\d,]*\.?\d+)\s*(kg|g|t|m3|m³|l)\b/iu.exec(text.replace('m³', 'm3'))
  const scale = scales[match?.[2]?.toLowerCase() ?? '']
  const amount = Number(match?.[1]?.replaceAll(',', ''))
  return scale === undefined || !Number.isFinite(amount) ? null : amount * scale
}
