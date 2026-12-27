import { detectNavigation } from '../adapters/navigation'
import { detectInventory } from '../adapters/ship-inventory'
import type { Preferences } from '../settings/model'
import { createSurface, symbol, type Changes } from './dom'
import { enhanceInventory } from './inventory'
import type { Panels } from './page'
import ships from '../styles/ships.css?inline'

/** Fixture-only integration. Neither this table shape nor its navigation is verified in play. */
export function readFleetStudy(doc: Document) {
  const navigation = detectNavigation(doc)
  const binding = detectInventory(doc)
  if (!navigation && !binding) return null
  return {
    table: binding?.table,
    hasNavigation: !!navigation,
    attach(host: HTMLElement) {
      if (navigation) navigation.nav.append(host)
      else binding?.main.before(host)
    },
    mount(
      changes: Changes,
      panels: Panels,
      theme: Preferences['theme'],
      shadowCss: string,
      rebuild: () => void,
    ) {
      const style = changes.own(doc.createElement('style'))
      style.textContent = ships
      doc.head.append(style)
      if (navigation) {
        changes.mark(navigation.nav, 'nav')
        const brand = createSurface('meridian-brand', shadowCss)
        changes.mark(brand.host, 'theme', theme)
        navigation.nav.prepend(changes.own(brand.host))
        panels.brand = brand.container
        for (const link of navigation.links) {
          changes.mark(link.element, 'destination', link.destination)
          link.element.prepend(changes.own(symbol(link.destination, 19)))
        }
      }
      if (binding) {
        const filters = createSurface('meridian-filters', shadowCss)
        const detail = createSurface('meridian-inspector', shadowCss)
        changes.mark(filters.host, 'theme', theme)
        changes.mark(detail.host, 'theme', theme)
        binding.heading.after(changes.own(filters.host))
        binding.form.after(changes.own(detail.host))
        panels.filters = filters.container
        panels.detail = detail.container
        return enhanceInventory(binding, rebuild, () => {
          queueMicrotask(() =>
            detail.container
              .querySelector<HTMLButtonElement>('.return-to-list')
              ?.focus({ preventScroll: true }),
          )
        })
      }
      return undefined
    },
  }
}
