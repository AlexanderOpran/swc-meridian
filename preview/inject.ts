import { createSurface } from '../src/integration/dom'
import { connectPage, shadowCss } from '../src/integration/page'
import { defaults } from '../src/settings/model'
import { previewLink, previewTheme } from './theme'

// Only called after a preview fixture mounts. Native fixtures stay bare so
// the isolated browser tests exercise the extension they actually installed.
export function injectPreview() {
  const stop = connectPage(
    createSurface('meridian-deck', shadowCss),
    { ...defaults, theme: previewTheme },
    () => {
      window.open(previewLink('./log.html'), '_blank', 'noopener')
      return Promise.resolve()
    },
    'fixtures',
  )
  if (import.meta.hot) import.meta.hot.dispose(stop)
}
