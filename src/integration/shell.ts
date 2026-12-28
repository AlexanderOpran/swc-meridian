import { shallowRef, type ShallowRef } from 'vue'
import { mastheadControls, readMasthead, readStrip, type GameStrip } from '../adapters/game-strip'
import {
  stationAnchor,
  stationGroups,
  readDestinations,
  type GameFrame,
  type PageScope,
} from '../adapters/game-shell'
import { slot, type Destination } from '../features/shell/directory'
import { station } from '../features/shell/stations'
import { drawGlyph } from './draw'
import { Changes, discardCopies } from './dom'
import { arrangeDock } from './dock'

export interface ShellController {
  links: ShallowRef<Destination[]>
  strip: ShallowRef<GameStrip | null>
  dock: ReturnType<typeof arrangeDock>
  ready: () => void
}

/** The masthead gives its height to the page. A banner in it moves to the game's menu. */
function watchScenery(frame: GameFrame, changes: Changes) {
  const { scenery } = frame
  let marker = new Changes()
  let shown: string | undefined
  function update() {
    const masthead = readMasthead(scenery)
    const state = masthead ? (masthead.banner ? 'banner' : 'plain') : ''
    if (state === shown) return
    shown = state
    marker.close()
    marker = new Changes()
    if (state) marker.mark(scenery, 'scenery', state)
  }
  update()
  const observer = new MutationObserver(update)
  observer.observe(scenery, {
    childList: true,
    attributes: true,
    attributeFilter: ['id', 'class', ...mastheadControls],
    characterData: true,
    subtree: true,
  })
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      marker.close()
    },
    { once: true },
  )
}

/** The clock ticks every second. Only a change that a player can see reaches the bar. */
function watchStrip(frame: GameFrame, changes: Changes, strip: ShallowRef<GameStrip | null>) {
  const panel = frame.header.querySelector(':scope > .header_alertcontainer')
  if (!panel) return
  let cover = new Changes()
  let last = ''
  const refresh = () => {
    const next = readStrip(panel)
    const text = JSON.stringify(next)
    if (text === last) return
    last = text
    strip.value = next
    cover.close()
    cover = new Changes()
    if (next) cover.mark(panel, 'strip')
  }
  refresh()
  const observer = new MutationObserver(refresh)
  observer.observe(panel, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['href', 'title', 'alt', 'class'],
  })
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      cover.close()
    },
    { once: true },
  )
}

function decorateStation(icon: HTMLAnchorElement, label: string, changes: Changes) {
  const art = station(label)
  if (!art) return
  const mark = drawGlyph(art, changes)
  changes.mark(mark, 'insignia')
  if (!icon.textContent?.trim() && !icon.hasAttribute('aria-labelledby'))
    changes.supply(icon, 'aria-label', 'View ' + label)
  icon.prepend(mark)
}

export function enhanceFrame(
  frame: GameFrame,
  changes: Changes,
  scope: PageScope,
  ownedItems: boolean,
  bridge: HTMLElement,
  spine: HTMLElement,
): ShellController {
  const links = shallowRef<Destination[]>([])
  const strip = shallowRef<GameStrip | null>(null)
  watchStrip(frame, changes, strip)
  let sources: HTMLAnchorElement[] = []
  let icons: (HTMLAnchorElement | null)[] = []
  let highlight = new Changes()
  let groups = new Changes()
  changes.mark(frame.grid, 'shell')
  const dock = arrangeDock(frame, bridge, changes, spine)
  function refresh() {
    const next = readDestinations(frame, scope, ownedItems)
    const previous = links.value
    const changed =
      previous.length !== next.length ||
      next.some(
        ({ link }, index) =>
          link.label !== previous[index]?.label ||
          link.href !== previous[index]?.href ||
          link.current !== previous[index]?.current,
      )
    const nextIcons = next.map(({ element, link }) => stationAnchor(element, link.label))
    if (
      changed ||
      next.some(
        ({ element }, index) =>
          sources[index] !== element ||
          icons[index] !== nextIcons[index] ||
          (icons[index] && !icons[index].querySelector('[data-meridian-insignia]')),
      )
    ) {
      highlight.close()
      highlight = new Changes()
      icons = nextIcons
      sources = next.map(({ element, link }, index) => {
        highlight.mark(element, 'route', link.group)
        if (link.current) highlight.mark(element, 'current')
        // One order in every menu. The nodes stay where the game put them.
        const cell = element.closest('.inventory-item, ul.menu, .header_topmenu li')
        if (cell) highlight.mark(cell, 'order', String(slot(link) + 1))
        const icon = icons[index]
        if (icon) decorateStation(icon, link.label, highlight)
        return element
      })
    }
    groups.close()
    groups = new Changes()
    for (const { section, columns } of stationGroups(frame.rail))
      groups.mark(section, 'stations', String(columns))
    if (changed) links.value = next.map(({ link }) => link)
  }

  /** A category without anything in it steps back. It stays a link and keeps its place. */
  let empty = new Changes()
  function readCounts() {
    empty.close()
    empty = new Changes()
    for (const count of frame.rail.querySelectorAll('.inventory-data-area > div:nth-child(2)')) {
      const item = count.closest('.inventory-item')
      if (item && count.textContent?.trim() === '0') empty.mark(item, 'none')
    }
  }

  // Counter updates never replace the Vue tree, a focused search or the selected item.
  const observer = new MutationObserver((records) => {
    discardCopies(records)
    const changed = records.some(({ target }) => {
      const element = target instanceof Element ? target : target.parentElement
      return !element?.closest('.inventory-data-area > div:nth-child(2)')
    })
    if (changed) refresh()
    readCounts()
  })
  const options = {
    attributes: true,
    attributeFilter: [
      'class',
      'style',
      'title',
      'hidden',
      'target',
      'href',
      'aria-disabled',
      'aria-hidden',
      'onclick',
      'download',
      'id',
      'inert',
      'ping',
      'rel',
      'role',
      'referrerpolicy',
    ],
    childList: true,
    characterData: true,
    subtree: true,
  }
  refresh()
  readCounts()
  observer.observe(frame.rail, options)
  const menu = frame.header.querySelector(':scope > .header_topmenu')
  if (menu) observer.observe(menu, options)
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      highlight.close()
      groups.close()
      empty.close()
    },
    { once: true },
  )
  return { links, strip, dock, ready: () => watchScenery(frame, changes) }
}
