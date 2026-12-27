import { createApp, markRaw } from 'vue'
import { includeStudies } from '../build-mode'
import { readFleetStudy } from './fleet-study'
import { detectItems } from '../adapters/items'
import { acceptsFrame, detectFrame, type PageScope } from '../adapters/game-shell'
import type { Preferences } from '../settings/model'
import GameDeck from './GameDeck.vue'
import { Changes, createSurface, discardCopies, type Surface } from './dom'
import type { InventoryController } from './inventory'
import { enhanceItems, type ItemsController } from './items'
import { enhanceFrame, type ShellController } from './shell'
import { needsRebuild } from './structure'
import nativeCss from '../styles/native.css?inline'
import shadowCss from '../styles/injected.css?inline'
import bridgeCss from '../styles/bridge.css?inline'
import spineCss from '../styles/spine.css?inline'
import font from '../styles/font.css?inline'

export { shadowCss }

export interface Panels {
  bridge: HTMLElement | null
  spine: HTMLElement | null
  brand: HTMLElement | null
  filters: HTMLElement | null
  detail: HTMLElement | null
}

/** A single Vue tree owns the controls and its isolated Teleport destinations. */
export function connectPage(
  surface: Surface,
  settings: Preferences,
  openLog: () => Promise<void>,
  scope: PageScope = 'verified',
): () => void {
  let stop: (() => void) | undefined
  let activeTable: HTMLTableElement | undefined
  let fleetExample = false
  const observer = new MutationObserver((records) => {
    if (records.some((record) => needsRebuild(record, activeTable, fleetExample))) {
      // Adapters handle their own row and link mutations. A replacement of
      // the entire form or frame has to be cleaned before its first read.
      if (surface.host.isConnected || activeTable) discardCopies(records)
      rebuild()
    }
  })

  function rebuild() {
    observer.disconnect()
    stop?.()
    activeTable = undefined
    fleetExample = false
    // WXT inserts the host before onMount. Leave no empty element on an unknown page.
    surface.host.remove()
    const changes = new Changes()
    let inventory: InventoryController | undefined
    let shell: ShellController | undefined
    let items: ItemsController | undefined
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
      // The frame has its own evidence. A valid route never implies a compatible table.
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
      addStyle(font)
      changes.mark(surface.host, 'owned')
      changes.mark(surface.host, 'theme', settings.theme)
      const panels: Panels = { bridge: null, spine: null, brand: null, filters: null, detail: null }
      if (settings.redesign) {
        changes.mark(document.documentElement, 'ui')
        changes.mark(document.documentElement, 'theme', settings.theme)
        addStyle(nativeCss)
        if (frame) {
          const bridge = createSurface('meridian-bridge', bridgeCss)
          changes.mark(bridge.host, 'theme', settings.theme)
          const spine =
            settings.theme === 'eclipse' ? createSurface('meridian-stations', spineCss) : null
          if (spine) {
            changes.mark(spine.host, 'theme', settings.theme)
            panels.spine = spine.container
          }
          shell = enhanceFrame(
            frame,
            changes,
            scope,
            !!personal,
            changes.own(bridge.host),
            spine ? changes.own(spine.host) : undefined,
          )
          panels.bridge = bridge.container
        }
        if (personal) {
          activeTable = personal.table
          const detail = createSurface('meridian-item-detail', shadowCss)
          changes.mark(detail.host, 'theme', settings.theme)
          personal.root.after(changes.own(detail.host))
          items = enhanceItems(personal, surface, detail, rebuild, frame)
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
  return () => {
    observer.disconnect()
    stop?.()
  }
}
