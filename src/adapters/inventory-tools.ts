/** The controls around every inventory list of the game: its tabs, views, panels, pages and selection. */
import { fill, wordsOf } from './controls'
import { safeDestination } from './navigation'

export interface ToolLink {
  readonly label: string
  readonly href: string
  readonly current: boolean
}

export interface ToolPanel {
  readonly label: string
  /** The game shows the panel on the page. The same press closes it again. */
  readonly press: () => void
}

export interface Choice {
  readonly label: string
  readonly choose: () => void
}

export interface InventoryTools {
  /** Whose gear this is: owned, assigned to me, carried by me. */
  readonly tabs: readonly ToolLink[]
  readonly panels: readonly ToolPanel[]
  readonly tags: string
  readonly views: readonly ToolLink[]
  /** “1 – 12”, in the game's own numbers. */
  readonly range: string
  readonly pages: readonly ToolLink[]
  /** The game's own ways to check many at once. */
  readonly choices: readonly Choice[]
  /** The address of exactly this view, with its order and filter. */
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

/**
 * Null when a part of the bar is new here. Then the game's own bar stays in view, because no
 * control may get lost.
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
  for (const part of options.children) {
    if (part instanceof HTMLImageElement && part.matches('.ui-toggler[data-target]')) {
      const name = part.title.trim() || part.alt.trim()
      if (!name) return null
      panels.push({
        label: panelNames[name.toLowerCase()] ?? name,
        press() {
          if (part.isConnected) part.click()
        },
      })
    } else if (part instanceof HTMLAnchorElement && /tags/iu.test(part.pathname)) {
      if (!safeDestination(part)) return null
      tags = part.href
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
  if (!tabs.length || !range) return null

  const known = <T>(list: readonly (T | null)[]): readonly T[] | null =>
    list.every((entry) => entry !== null) ? list : null
  const all = { tabs: known(tabs), pages: known(pages), views: known(looks) }
  if (!all.tabs || !all.pages || !all.views) return null
  const mark = form.querySelector<HTMLAnchorElement>(':scope > .inventory_select .bookmark_area a')
  return {
    bookmark: mark && safeDestination(mark) ? mark.href : '',
    tabs: all.tabs,
    pages: all.pages,
    views: all.views,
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
