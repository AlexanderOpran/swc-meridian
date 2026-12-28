import { defaults, readTheme, type Theme } from '../src/settings/model'

// The theme is part of the link, so it can be shared. The default theme adds nothing, so tests with
// the installed extension see the original addresses.
const requested = new URLSearchParams(location.search).get('theme')
export const previewTheme: Theme = readTheme(requested) ?? defaults.theme

export function previewLink(path: string, theme: Theme = previewTheme) {
  const url = new URL(path, location.href)
  if (theme !== defaults.theme) url.searchParams.set('theme', theme)
  else if (url.searchParams.has('theme')) url.searchParams.delete('theme')
  return url.pathname + url.search + url.hash
}
