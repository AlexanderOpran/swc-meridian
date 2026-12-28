import { createApp, markRaw } from 'vue'
import { includeStudies } from '../build-mode'
import { readFleetStudy } from './fleet-study'
import { detectItems } from '../adapters/items'
import {
  acceptsFrame,
  detectFrame,
  readDestinations,
  type GameFrame,
  type PageScope,
} from '../adapters/game-shell'
import { slot } from '../features/shell/directory'
import type { Choice, Preferences } from '../settings/model'
import GameDeck from './GameDeck.vue'
import { Changes, createSurface, discardCopies, holdView, startStill, type Surface } from './dom'
import type { InventoryController } from './inventory'
import { enhanceItems, type ItemsController } from './items'
import { awaitScreen, findScreen, mountScreen, type ScreenController } from './screens'
import { enhanceFrame, type ShellController } from './shell'
import { watchLeaving, type Departure } from './page-change'
import { keepShape, sketch } from './shape'
import { gatherPictures } from './paint'
import { needsRebuild } from './structure'
import { wearTypeface } from './typeface'
import nativeCss from '../styles/native.css?inline'
import shadowCss from '../styles/injected.css?inline'
import bridgeCss from '../styles/bridge.css?inline'
import spineCss from '../styles/spine.css?inline'

export { shadowCss }

export interface Panels {
  bridge: HTMLElement | null
  spine: HTMLElement | null
  brand: HTMLElement | null
  filters: HTMLElement | null
  detail: HTMLElement | null
  screen: HTMLElement | null
}

/** After the animations of the first moment, and before most players press the next link. */
const settled = 450

function setOut({ pages, going }: ShellController, { header, column }: GameFrame): Departure {
  return {
    find(address) {
      const known = pages()
      const next = known.find(({ href }) => href === address)
      const here = known.find(({ current }) => current)
      return next && { place: slot(next), from: here ? slot(here) : 0 }
    },
    head(address) {
      going.value = address
    },
    bar: header.querySelector('meridian-bridge'),
    column,
  }
}

/**
 * Finds out what page this is, builds Meridian's interface on it and returns a function that takes
 * everything away again. One Vue app fills all shadow roots through teleports.
 */
export function connectPage(
  surface: Surface,
  settings: Preferences,
  openLog: () => Promise<void>,
  scope: PageScope = 'verified',
  keep?: (choice: Choice) => void,
): () => void {
  // Kept here, because the game can replace its form and the new one needs the same settings.
  let { layout, figure } = settings
  let stop: (() => void) | undefined
  let activeTable: HTMLTableElement | undefined
  let fleetExample = false
  // Also in native.css, but every rebuild replaces that. The browser drops the crossfade if the rule
  // is missing for only a moment.
  const crossfade = document.createElement('style')
  crossfade.dataset.meridianOwned = ''
  crossfade.textContent = '@view-transition { navigation: auto; }'
  let departure: Departure | null = null
  let noting: ReturnType<typeof setTimeout> | undefined
  const observer = new MutationObserver((records) => {
    let known: boolean | undefined
    const readable = () => (known ??= !!detectItems(document))
    if (records.some((record) => needsRebuild(record, activeTable, fleetExample, readable))) {
      // Changes inside a row or a menu are handled there. Here the game has replaced the whole form
      // or frame, possibly with a copy that still carries Meridian's marks.
      if (surface.host.isConnected || activeTable) discardCopies(records)
      rebuild()
    }
  })

  /** Remembers the shape of the finished page for the skeleton of the next visit. */
  function note(address: string, column: HTMLElement) {
    clearTimeout(noting)
    noting = setTimeout(() => {
      // Scrolled down or in a hidden tab, it isn't what the next visit starts with.
      if (window.scrollY || document.hidden || !column.isConnected) return
      keepShape(new URL(address), sketch(column)).catch(() => undefined)
    }, settled)
  }

  function rebuild() {
    observer.disconnect()
    departure = null
    const settle = holdView()
    if (!crossfade.isConnected && settings.enabled && settings.redesign)
      document.head.append(crossfade)
    stop?.()
    activeTable = undefined
    fleetExample = false
    // WXT has already inserted the host. An unknown page must not keep an empty element.
    surface.host.remove()
    const changes = new Changes()
    let inventory: InventoryController | undefined
    let shell: ShellController | undefined
    let items: ItemsController | undefined
    let screen: ScreenController | undefined
    let unmount: (() => void) | undefined
    stop = () => {
      unmount?.()
      inventory?.dispose()
      items?.dispose()
      changes.close()
      surface.host.remove()
    }
    try {
      if (
        !settings.enabled ||
        (!settings.redesign && !settings.tools) ||
        document.querySelector('input[type="password"]')
      )
        return
      // The frame and the table are checked separately. A page can have one without the other.
      const personal = detectItems(document)
      const candidate = detectFrame(document)
      const frame =
        candidate &&
        (!personal || personal.root.parentElement === candidate.column) &&
        acceptsFrame(candidate, scope, !!personal)
          ? candidate
          : null
      const checkFleet = includeStudies && !personal && !frame && scope === 'fixtures'
      fleetExample = checkFleet
      const study = checkFleet ? readFleetStudy(document) : null
      if (!study && !personal && !frame) return
      // Read before the first change. After it, every question about visibility makes the browser
      // lay out the whole page again.
      const dressed = settings.redesign ? frame : null
      const destinations = dressed ? readDestinations(dressed, scope, !!personal) : []
      const found = dressed && !personal ? findScreen(dressed.column) : null
      const addStyle = (css: string) => {
        const style = changes.own(document.createElement('style'))
        style.textContent = css
        document.head.append(style)
      }
      wearTypeface(changes)
      startStill(surface.host)
      changes.mark(surface.host, 'owned')
      changes.mark(surface.host, 'theme', settings.theme)
      const panels: Panels = {
        bridge: null,
        spine: null,
        brand: null,
        filters: null,
        detail: null,
        screen: null,
      }
      if (settings.redesign) {
        changes.mark(document.documentElement, 'ui')
        changes.mark(document.documentElement, 'theme', settings.theme)
        addStyle(nativeCss)
        if (frame) {
          const bridge = createSurface('meridian-bridge', bridgeCss)
          changes.mark(bridge.host, 'theme', settings.theme)
          const spine = createSurface('meridian-stations', spineCss)
          changes.mark(spine.host, 'theme', settings.theme)
          panels.spine = spine.container
          shell = enhanceFrame(
            frame,
            changes,
            scope,
            !!personal,
            changes.own(bridge.host),
            changes.own(spine.host),
            destinations,
          )
          panels.bridge = bridge.container
          if (!personal) {
            if (found) {
              // Only the Character page says it, so it is remembered for the others.
              const said = found.first.figure
              if (said && said !== figure) {
                figure = said
                keep?.(`figure-${figure}`)
              }
              const mounted = mountScreen(found, changes, { ...settings, figure }, rebuild)
              panels.screen = mounted.container
              screen = mounted.controller
            } else awaitScreen(frame.column, changes, rebuild)
          }
        }
        if (personal) {
          activeTable = personal.table
          const detail = createSurface('meridian-item-detail', shadowCss)
          changes.mark(detail.host, 'theme', settings.theme)
          personal.root.after(changes.own(detail.host))
          const tray = createSurface('meridian-tray', shadowCss)
          changes.mark(tray.host, 'theme', settings.theme)
          const bar = createSurface('meridian-tools', shadowCss)
          changes.mark(bar.host, 'theme', settings.theme)
          items = enhanceItems(personal, { deck: surface, detail, tray, bar }, rebuild, frame, {
            byPlace: layout === 'places',
            keep(byPlace) {
              layout = byPlace ? 'places' : 'list'
              keep?.(`layout-${layout}`)
            },
          })
        }
        if (study) {
          activeTable = study.table
          inventory = study.mount(changes, panels, settings.theme, shadowCss, rebuild)
        }
      }
      if (study) study.attach(surface.host)
      else if (personal) personal.root.before(surface.host)
      else if (frame && shell) frame.header.append(surface.host)
      else if (frame) frame.column.prepend(surface.host)
      const app = createApp(GameDeck, {
        panels: markRaw(panels),
        shell: shell ? markRaw(shell) : null,
        inventory: inventory ? markRaw(inventory) : null,
        items: items ? markRaw(items) : null,
        screen: screen ? markRaw(screen) : null,
        tools: settings.tools,
        standalone: !study?.hasNavigation,
        openLog,
      })
      gatherPictures()
      app.mount(surface.container)
      unmount = () => app.unmount()
      if (panels.bridge?.querySelector('.game-bar')) shell?.ready()
      if (frame && shell) {
        departure = setOut(shell, frame)
        const here = shell.pages().find(({ current }) => current)
        if (here) note(here.href, frame.column)
      }
    } catch {
      stop()
      activeTable = undefined
      console.warn('Meridian restored the original page after an integration error.')
    } finally {
      if (!unmount) crossfade.remove()
      settle()
      observer.observe(document.body, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: [
          'aria-current',
          'aria-label',
          'href',
          'download',
          'type',
          'class',
          'id',
          'hidden',
          'inert',
          ...(!activeTable
            ? [
                'value',
                'form',
                'data-id',
                'data-name',
                'data-typename',
                'colspan',
                'rowspan',
                'style',
                'aria-hidden',
              ]
            : []),
        ],
      })
    }
  }
  rebuild()
  const stopWatching =
    settings.enabled && settings.redesign ? watchLeaving(() => departure) : undefined
  return () => {
    stopWatching?.()
    clearTimeout(noting)
    crossfade.remove()
    observer.disconnect()
    const settle = holdView()
    stop?.()
    settle()
  }
}
