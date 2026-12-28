export interface Notice {
  readonly text: string
  readonly warning: boolean
}

/** A control that already stands on the game's page. Pressing it here presses the original once. */
export interface Control {
  readonly label: string
  readonly enabled: boolean
  readonly press: () => void
}

const silent =
  'script, style, template, noscript, [hidden], .hidden, [aria-hidden="true" i], [data-meridian-owned]'

/**
 * What the game hides is not there, whether it hides the thing itself or something around it.
 * Meridian's own curtain over the original page doesn't count.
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

/** The answer that the game writes at the top of a page. A red line in it makes it a warning. */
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

/** The named parts of one page. Every adapter looks for them here, so none reads a hidden one. */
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
 * Everything a form would send or offer. Compare it with what a screen shows of the form. A field
 * without a counterpart would be sent unseen, so even a hidden one counts.
 */
export function controlsIn(form: HTMLFormElement): Element[] {
  return Array.from(form.elements).filter(
    (element) =>
      !(element instanceof HTMLInputElement && element.type === 'hidden') &&
      !(element instanceof HTMLButtonElement && concealed(element)),
  )
}

/** Only words the game shows. Fields and scripts are never read as text. */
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

/** Hands a field what the player chose, and tells the page's own listeners once each. */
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

/** A place is usually a chain, from the outermost name inward. */
export function placeChain(element: Element | null | undefined): string[] {
  return wordsOf(element)
    .split(/\s*[,›»/]\s*/u)
    .filter(Boolean)
}

/** Local keys follow a thing from one spot on the page to another. No game id leaves the adapter. */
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

/** “1.2 kg”, “90 L” and “1,200 t” in kilograms or cubic meters. */
export function measure(text: string): number | null {
  const match = /(-?[\d,]*\.?\d+)\s*(kg|g|t|m3|m³|l)\b/iu.exec(text.replace('m³', 'm3'))
  const scale = scales[match?.[2]?.toLowerCase() ?? '']
  const amount = Number(match?.[1]?.replaceAll(',', ''))
  return scale === undefined || !Number.isFinite(amount) ? null : amount * scale
}
