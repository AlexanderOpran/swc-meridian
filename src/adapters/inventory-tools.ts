/** Reads the controls around the game's inventory lists: tabs, views, panels, pages, selection. */
import { concealed, fill, wordsOf } from './controls'
import { safeDestination } from './navigation'

export interface ToolLink {
  readonly label: string
  readonly href: string
  readonly current: boolean
}

export interface ToolPanel {
  readonly label: string
  /** Opens the panel on the game's page, or closes it again. */
  readonly press: () => void
  /** Reports whether the panel is open, before the next picture and after each change. */
  readonly follow: (report: (open: boolean) => void) => () => void
}

export interface Choice {
  readonly label: string
  readonly choose: () => void
}

export interface InventoryTools {
  /** Which gear is listed: owned by the player, assigned to them or carried by them. */
  readonly tabs: readonly ToolLink[]
  readonly panels: readonly ToolPanel[]
  readonly tags: string
  /** Other pages about this list, such as the manifests of a cargo hold. */
  readonly links: readonly ToolLink[]
  readonly views: readonly ToolLink[]
  /** The numbers of the listed rows, such as “1 – 12”. An empty list has none. */
  readonly range: string
  readonly pages: readonly ToolLink[]
  /** The game's options to check several rows at once. */
  readonly choices: readonly Choice[]
  /** Link to this exact view with its order and filter. Empty when the page has none. */
  readonly bookmark: string
}

const panelNames: Readonly<Record<string, string>> = {
  sorting: 'Sort',
  filtering: 'Filter',
  export: 'Export',
}

const bare = (text: string) => text.replace(/^\[\s*|\s*\]$/gu, '').trim()

function linkOf(element: HTMLAnchorElement, label: string, current: boolean): ToolLink | null {
  return label && safeDestination(element) ? { label, href: element.href, current } : null
}

function followPanel(target: string, report: (open: boolean) => void): () => void {
  const panel = target.startsWith('#') && document.getElementById(target.slice(1))
  if (!panel) return () => undefined
  const tell = () => report(panel.isConnected && !concealed(panel))
  const observer = new MutationObserver(tell)
  observer.observe(panel, { attributeFilter: ['class', 'style', 'hidden'] })
  // The answer needs the layout of the page. In the next frame the browser has to work it out anyway.
  const first = requestAnimationFrame(tell)
  return () => {
    cancelAnimationFrame(first)
    observer.disconnect()
  }
}

/**
 * Null when the bar has an unknown part. The game's own bar then stays, so no control gets lost.
 */
export function readInventoryTools(form: HTMLFormElement): InventoryTools | null {
  const head = form.querySelector(':scope > .inventory_header')
  const options = head?.querySelector(':scope > .inventory_options')
  const middle = head?.querySelector(':scope > .inventory_middle')
  const views = head?.querySelector(':scope > .inventory_view_options')
  const pick = form.querySelector<HTMLSelectElement>(
    ':scope > .inventory_select select.tagSelection',
  )
  if (!head || !options || !middle || !views || !pick || head.children.length !== 3) return null

  const panels: ToolPanel[] = []
  let tags = ''
  const links: (ToolLink | null)[] = []
  for (const part of options.children) {
    if (part instanceof HTMLImageElement && part.matches('.ui-toggler[data-target]')) {
      const name = part.title.trim() || part.alt.trim()
      if (!name) return null
      panels.push({
        label: panelNames[name.toLowerCase()] ?? name,
        press() {
          if (part.isConnected) part.click()
        },
        follow: (report) => followPanel(part.dataset.target ?? '', report),
      })
    } else if (part instanceof HTMLAnchorElement && /tags/iu.test(part.pathname)) {
      if (!safeDestination(part)) return null
      tags = part.href
    } else if (part instanceof HTMLAnchorElement) {
      const icon = part.querySelector('img')
      links.push(linkOf(part, (icon?.title || icon?.alt || wordsOf(part)).trim(), false))
    } else return null
  }

  const looks = Array.from(views.children, (part) => {
    const icon = part.querySelector('img')
    if (!(part instanceof HTMLAnchorElement) || !icon) return null
    return linkOf(part, (icon.title || icon.alt).trim(), icon.matches('.border3'))
  })

  const tabs: (ToolLink | null)[] = []
  const pages: (ToolLink | null)[] = []
  let range = ''
  for (const link of middle.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const words = bare(wordsOf(link))
    const mine = /^my\s+(owned|assigned|\p{L}+)\s+/iu.exec(words)
    const current = !!link.closest('.active')
    if (mine) tabs.push(linkOf(link, mine[1] ?? '', current))
    else pages.push(linkOf(link, words.replace(/\s*-\s*/u, ' – '), current))
  }
  for (const part of middle.querySelectorAll('.active'))
    if (/^\[?\s*\d[\d,]*\s*-\s*\d[\d,]*\s*\]?$/u.test(wordsOf(part)))
      range = bare(wordsOf(part)).replace(/\s*-\s*/u, ' – ')
  if (!tabs.length || (pages.length && !range)) return null

  const known = <T>(list: readonly (T | null)[]): readonly T[] | null =>
    list.every((entry) => entry !== null) ? list : null
  const all = { tabs: known(tabs), pages: known(pages), views: known(looks), links: known(links) }
  if (!all.tabs || !all.pages || !all.views || !all.links) return null
  const mark = form.querySelector<HTMLAnchorElement>(':scope > .inventory_select .bookmark_area a')
  return {
    bookmark: mark && safeDestination(mark) ? mark.href : '',
    tabs: all.tabs,
    pages: all.pages,
    views: all.views,
    links: all.links,
    panels,
    tags,
    range,
    choices: Array.from(pick.options, (option) => ({
      label: option.text.trim(),
      choose() {
        fill(pick, option.value, ['change'])
      },
    })).filter(({ label }) => label),
  }
}
