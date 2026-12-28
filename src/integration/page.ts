import { createApp, markRaw } from 'vue'
import { includeStudies } from '../build-mode'
import { readFleetStudy } from './fleet-study'
import { detectItems } from '../adapters/items'
import { acceptsFrame, detectFrame, type PageScope } from '../adapters/game-shell'
import type { Choice, Preferences } from '../settings/model'
import GameDeck from './GameDeck.vue'
import { Changes, createSurface, discardCopies, holdView, startStill, type Surface } from './dom'
import type { InventoryController } from './inventory'
import { enhanceItems, type ItemsController } from './items'
import { awaitScreen, findScreen, mountScreen, type ScreenController } from './screens'
import { enhanceFrame, type ShellController } from './shell'
import { watchLeaving } from './page-change'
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

  function rebuild() {
    observer.disconnect()
    const settle = holdView()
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
          )
          panels.bridge = bridge.container
          if (!personal) {
            const found = findScreen(frame.column)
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
      app.mount(surface.container)
      unmount = () => app.unmount()
      if (panels.bridge?.querySelector('.game-bar')) shell?.ready()
    } catch {
      stop()
      activeTable = undefined
      console.warn('Meridian restored the original page after an integration error.')
    } finally {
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
  const stopWatching = settings.enabled && settings.redesign ? watchLeaving() : undefined
  return () => {
    stopWatching?.()
    observer.disconnect()
    const settle = holdView()
    stop?.()
    settle()
  }
}
