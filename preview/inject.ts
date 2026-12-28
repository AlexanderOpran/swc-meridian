import { createSurface } from '../src/integration/dom'
import { connectPage, shadowCss } from '../src/integration/page'
import { loadTypeface } from '../src/integration/typeface'
import { defaults } from '../src/settings/model'
import { previewLink, previewTheme } from './theme'

// Only the preview pages call this. The plain game pages in this folder don't, so tests there run
// against the installed extension.
export async function injectPreview() {
  await loadTypeface()
  // The extension keeps these two in its settings. The preview keeps them in session storage.
  const layout = sessionStorage.getItem('layout') === 'list' ? 'list' : defaults.layout
  const figure = sessionStorage.getItem('figure') === 'woman' ? 'woman' : defaults.figure
  const stop = connectPage(
    createSurface('meridian-deck', shadowCss),
    { ...defaults, theme: previewTheme, layout, figure },
    () => {
      window.open(previewLink('./log.html'), '_blank', 'noopener')
      return Promise.resolve()
    },
    'fixtures',
    (choice) => {
      const [name = '', value = ''] = choice.split('-')
      sessionStorage.setItem(name, value)
    },
  )
  if (import.meta.hot) import.meta.hot.dispose(stop)
}
