import type { Theme } from '../src/settings/model'

// Keep preview choices in shareable local URLs. Bare fixtures keep their
// original destination queries so the installed extension can be tested independently.
export const previewTheme: Theme =
  new URLSearchParams(location.search).get('theme') === 'daywatch' ? 'daywatch' : 'sounding'

export function previewLink(path: string, theme: Theme = previewTheme) {
  const url = new URL(path, location.href)
  if (theme === 'daywatch') url.searchParams.set('theme', theme)
  else if (url.searchParams.has('theme')) url.searchParams.delete('theme')
  return url.pathname + url.search + url.hash
}
