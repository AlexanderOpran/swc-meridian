export type Outline = { lines: string[] } | { stopped: string }

// Serialized for one read-only evaluation of an approved tab. It returns the shape of a page: tags,
// classes, control types and the game's own words. Everything else is replaced right here, so no
// name, number, message, value or link target crosses this boundary.
export function outlineScreen(
  vocabulary: readonly string[],
  origin: string,
  region = '.swc-content-left',
): Outline {
  if (window.top !== window || location.origin !== origin) return { stopped: 'wrong-origin' }
  if (
    document.querySelector(
      'input[type="password" i], form[action*="login" i], form[action*="signin" i], form[action*="sign-in" i]',
    )
  )
    return { stopped: 'sign-in' }

  const known = new Set(vocabulary)
  const mostLines = 1600
  const mostWords = 26
  const samples = 4

  function mask(text: string): string {
    return text
      .normalize('NFC')
      .replaceAll(/[\p{L}\p{M}\p{N}_'’]+/gu, (word) => {
        if (/^\p{N}+$/u.test(word)) return '0'
        const plain = word.toLowerCase()
        if (known.has(plain)) return word
        if (/^\p{Lu}/u.test(word)) return 'Aa'
        return /\p{N}/u.test(word) ? 'a0' : 'aa'
      })
      .replaceAll(/[^\p{L}\p{N}\s.,:;/()[\]%+\-–—−*&<>=?!#|'"]/gu, '~')
      .replaceAll(/\s+/gu, ' ')
      .trim()
  }

  function words(text: string): string {
    const count = text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0
    return count > mostWords ? `(${count > 80 ? 'long text' : 'text'})` : mask(text)
  }

  // The names and places that this page shows. They must not come back inside an id or a class.
  const shown = new Set(
    Array.from(document.body.textContent.matchAll(/\p{Lu}[\p{L}\p{M}]{3,}/gu), ([word]) =>
      word.toLowerCase(),
    ).filter((word) => !known.has(word)),
  )

  /** Names that the game's own code uses. One that looks generated or typed is withheld. */
  function token(name: string): string {
    if (!/^[A-Za-z_-][\w[\]:.-]{0,47}$/.test(name)) return '(withheld)'
    const letters = name.toLowerCase()
    if (Array.from(shown).some((word) => letters.includes(word))) return '(withheld)'
    const plain = name.replaceAll(/\d+/g, '0')
    return (plain.match(/0/g)?.length ?? 0) > 3 ? '(withheld)' : plain
  }

  function target(value: string): string {
    if (/^\s*javascript:/i.test(value)) return 'javascript:' + calls(value)
    if (value.startsWith('#')) return '#' + token(value.slice(1) || '_')
    let url: URL
    try {
      url = new URL(value, location.href)
    } catch {
      return '(unreadable)'
    }
    if (url.origin !== origin) return '(another site)'
    const path = url.pathname
      .split('/')
      .map((part) => {
        const [stem = '', ...rest] = part.split('.')
        const kind = rest.at(-1)
        return mask(stem.replaceAll(/[_-]/g, ' ')) + (kind && kind.length < 5 ? '.' + kind : '')
      })
      .join('/')
    const query = Array.from(url.searchParams, ([key, entry]) => `${token(key)}=${mask(entry)}`)
    return path + (query.length ? '?' + query.join('&') : '') + (url.hash ? '#…' : '')
  }

  function calls(code: string): string {
    const names = Array.from(code.matchAll(/([A-Za-z_$][\w$.]{0,47})\s*\(/g), (hit) => hit[1] ?? '')
    return Array.from(new Set(names), token).join(', ')
  }

  const plainAttributes = new Set([
    'type',
    'role',
    'method',
    'colspan',
    'rowspan',
    'scope',
    'for',
    'name',
    'target',
    'enctype',
    'form',
    'multiple',
  ])
  const stateAttributes = new Set(['disabled', 'checked', 'readonly', 'required', 'hidden', 'open'])
  const textAttributes = new Set(['title', 'alt', 'aria-label', 'placeholder', 'summary'])

  function attribute(element: Element, { name, value }: Attr): string {
    if (name.startsWith('data-meridian') || name === 'class' || name === 'id') return ''
    if (stateAttributes.has(name)) return name
    if (plainAttributes.has(name))
      return `${name}=${/^\d+$/.test(value) && name.endsWith('span') ? value : token(value)}`
    if (textAttributes.has(name)) return `${name}="${words(value)}"`
    if (name === 'href' || name === 'action' || name === 'src') return `${name}=${target(value)}`
    if (name.startsWith('on')) return `${name}=${calls(value)}`
    if (name === 'value') {
      const kind = element.getAttribute('type')?.toLowerCase() ?? ''
      const label = element.matches('button, option') || ['submit', 'button'].includes(kind)
      const choice = kind === 'radio' || kind === 'checkbox'
      // An option's value is a word of the game's code, or the number of a record.
      if (element.localName === 'option' && /^[a-z][a-z_]+$/i.test(value))
        return `value=${token(value)}`
      return label || choice ? `value="${words(value)}"` : 'value'
    }
    if (name === 'style')
      return /display\s*:\s*none/i.test(value)
        ? 'style=hidden'
        : /width\s*:\s*[\d.]+%/i.test(value)
          ? 'style=width%'
          : ''
    return name.startsWith('data-') || name.startsWith('aria-') ? token(name) : ''
  }

  function outline(element: Element, depth: number): string[] {
    if (
      element.localName.startsWith('meridian-') ||
      element.hasAttribute('data-meridian-owned') ||
      element.matches('script, style, link, meta, noscript, template, iframe, object, embed')
    )
      return []
    const indent = '  '.repeat(depth)
    const id = element.id ? '#' + token(element.id) : ''
    const classes = Array.from(element.classList, (name) => '.' + token(name)).join('')
    const facts = Array.from(element.attributes, (entry) => attribute(element, entry)).filter(
      Boolean,
    )
    const unseen = element.checkVisibility?.() === false ? ' (unseen)' : ''
    const head =
      indent + element.localName + id + classes + (facts.length ? ` [${facts.join(' ')}]` : '')
    if (element.localName === 'svg' || element.localName === 'canvas') return [head + unseen]
    // What was typed into a field is never read.
    if (element.localName === 'textarea') return [head + unseen]

    const parts: { kind: string; lines: string[] }[] = []
    for (const node of element.childNodes) {
      if (node instanceof Text) {
        const text = words(node.data)
        if (text) parts.push({ kind: '', lines: [`${indent}  "${text}"`] })
      } else if (node instanceof Element) {
        const lines = outline(node, depth + 1)
        if (lines.length)
          parts.push({ kind: node.localName + '.' + Array.from(node.classList).join('.'), lines })
      }
    }
    const [only] = parts
    if (parts.length === 1 && only?.kind === '' && only.lines[0])
      return [`${head}${unseen} ${only.lines[0].trim()}`]

    const body: string[] = []
    const seen = new Map<string, number>()
    let last = ''
    let repeats = 0
    let more = 0
    const flush = () => {
      if (repeats) body.push(`${indent}  … ${repeats} the same`)
      if (more) body.push(`${indent}  … ${more} of the same kind`)
      repeats = 0
      more = 0
    }
    for (const { kind, lines } of parts) {
      const whole = lines.join('\n')
      if (whole === last) {
        repeats += 1
        continue
      }
      const count = seen.get(kind) ?? 0
      if (kind && count >= samples * (kind.startsWith('tr') || kind.startsWith('td') ? 3 : 2)) {
        more += 1
        continue
      }
      flush()
      seen.set(kind, count + 1)
      last = whole
      body.push(...lines)
    }
    flush()
    return [head + unseen, ...body]
  }

  const main = document.querySelector(region) ?? document.body
  const frames = document.querySelectorAll('iframe, frame').length
  const lines = [
    `page ${target(location.href)}`,
    `root ${main === document.body ? 'body' : region}, ${frames} frames`,
    ...outline(main, 0),
  ]
  return {
    lines:
      lines.length > mostLines
        ? [...lines.slice(0, mostLines), `… ${lines.length - mostLines} more lines`]
        : lines,
  }
}
