import { createSurface } from '../src/integration/dom'
import { connectPage, shadowCss } from '../src/integration/page'
import { loadTypeface } from '../src/integration/typeface'
import { defaults } from '../src/settings/model'
import { previewLink, previewTheme } from './theme'

// Only called after a preview fixture mounts. Native fixtures stay bare so
// the isolated browser tests exercise the extension they actually installed.
export async function injectPreview() {
  await loadTypeface()
  // The extension keeps this in its own settings.
  const layout = sessionStorage.getItem('layout') === 'list' ? 'list' : defaults.layout
  const stop = connectPage(
    createSurface('meridian-deck', shadowCss),
    { ...defaults, theme: previewTheme, layout },
    () => {
      window.open(previewLink('./log.html'), '_blank', 'noopener')
      return Promise.resolve()
    },
    'fixtures',
    (next) => {
      sessionStorage.setItem('layout', next)
    },
  )
  if (import.meta.hot) import.meta.hot.dispose(stop)
}
