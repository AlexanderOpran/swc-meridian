import { shallowRef, type ShallowRef } from 'vue'
import {
  alertSignals,
  stationAnchor,
  stationGroups,
  decorationOnly,
  readDestinations,
  type GameFrame,
  type PageScope,
} from '../adapters/game-shell'
import type { Destination } from '../features/shell/directory'
import { station } from '../features/shell/stations'
import { eclipseGlyph, stationColor } from '../features/shell/eclipse-glyphs'
import { Changes, discardCopies } from './dom'
import { arrangeDock } from './dock'

export interface ShellController {
  links: ShallowRef<Destination[]>
  dock: ReturnType<typeof arrangeDock>
  ready: () => void
}

function watchScenery(frame: GameFrame, changes: Changes) {
  const { scenery } = frame
  let marker = new Changes()
  function update() {
    const decorative = decorationOnly(scenery)
    if (decorative === scenery.hasAttribute('data-meridian-scenery')) return
    marker.close()
    marker = new Changes()
    if (decorative) marker.mark(scenery, 'scenery')
  }
  update()
  const observer = new MutationObserver(update)
  observer.observe(scenery, {
    childList: true,
    attributes: true,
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

function watchSignals(frame: GameFrame, changes: Changes) {
  const panel = frame.header.querySelector(':scope > .header_alertcontainer')
  if (!panel) return
  let icons = new Changes()
  const refresh = () => {
    icons.close()
    icons = new Changes()
    for (const { element, name } of alertSignals(panel)) icons.mark(element, 'signal', name)
  }
  refresh()
  const observer = new MutationObserver((records) => {
    discardCopies(records)
    refresh()
  })
  observer.observe(panel, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['href'],
  })
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      icons.close()
    },
    { once: true },
  )
}

function decorateStation(icon: HTMLAnchorElement, label: string, changes: Changes, solid: boolean) {
  const shape = solid ? eclipseGlyph(label) : undefined
  const plate = shape
    ? { outline: shape.body, seam: shape.cut, light: shape.light }
    : station(label)
  if (!plate) return
  const ns = 'http://www.w3.org/2000/svg'
  const svg = changes.own(document.createElementNS(ns, 'svg'))
  changes.mark(svg, 'insignia')
  if (shape) changes.mark(svg, 'solid')
  changes.mark(svg, 'tone', stationColor(label))
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  for (const layer of [plate.outline, plate.seam, plate.light]) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', layer)
    if (layer === plate.seam) path.setAttribute('pathLength', '1')
    svg.append(path)
  }
  if (!icon.textContent?.trim() && !icon.hasAttribute('aria-labelledby'))
    changes.supply(icon, 'aria-label', 'View ' + label)
  icon.prepend(svg)
}

export function enhanceFrame(
  frame: GameFrame,
  changes: Changes,
  scope: PageScope,
  ownedItems: boolean,
  bridge: HTMLElement,
  spine?: HTMLElement,
): ShellController {
  const links = shallowRef<Destination[]>([])
  let sources: HTMLAnchorElement[] = []
  let icons: (HTMLAnchorElement | null)[] = []
  let highlight = new Changes()
  let groups = new Changes()
  changes.mark(frame.grid, 'shell')
  watchSignals(frame, changes)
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
        const icon = icons[index]
        if (icon) decorateStation(icon, link.label, highlight, !!spine)
        return element
      })
    }
    groups.close()
    groups = new Changes()
    for (const { section, columns } of stationGroups(frame.rail))
      groups.mark(section, 'stations', String(columns))
    if (changed) links.value = next.map(({ link }) => link)
  }

  // Counter updates never replace the Vue tree, a focused search or the selected item.
  const observer = new MutationObserver((records) => {
    discardCopies(records)
    const changed = records.some(({ target }) => {
      const element = target instanceof Element ? target : target.parentElement
      return !element?.closest('.inventory-data-area > div:nth-child(2)')
    })
    if (changed) refresh()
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
  observer.observe(frame.rail, options)
  const menu = frame.header.querySelector(':scope > .header_topmenu')
  if (menu) observer.observe(menu, options)
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      highlight.close()
      groups.close()
    },
    { once: true },
  )
  return { links, dock, ready: () => watchScenery(frame, changes) }
}
