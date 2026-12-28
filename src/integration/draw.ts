import { layers, type Glyph } from '../ui/glyph'
import type { Changes } from './dom'

const ns = 'http://www.w3.org/2000/svg'

/** The same glyphs as SolidGlyph.vue, as SVG elements for use in the game's own markup. */
export function drawGlyph(art: Glyph, changes: Changes): SVGSVGElement {
  const svg = changes.own(document.createElementNS(ns, 'svg'))
  changes.mark(svg, 'tone', art.tone)
  if (art.flare) changes.mark(svg, 'flare')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill-rule', 'evenodd')
  svg.setAttribute('aria-hidden', 'true')
  for (const layer of layers) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', art[layer])
    svg.append(path)
  }
  return svg
}
