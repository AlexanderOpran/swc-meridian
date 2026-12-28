import { onUnmounted, watch } from 'vue'
import type { Theme } from './model'

/**
 * Sets the theme on the document of an extension page. Injected views set it on their own hosts.
 */
export function useDocumentTheme(theme: () => Theme) {
  const root = document.documentElement
  const previous = root.dataset.meridianTheme
  watch(
    theme,
    (value) => {
      root.dataset.meridianTheme = value
    },
    { immediate: true },
  )
  onUnmounted(() => {
    if (previous === undefined) delete root.dataset.meridianTheme
    else root.dataset.meridianTheme = previous
  })
}
