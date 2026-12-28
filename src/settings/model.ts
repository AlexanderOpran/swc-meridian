export const themes = [
  { value: 'nightwatch', label: 'Nightwatch', tone: 'Dark', accent: 'sea glass' },
  { value: 'daywatch', label: 'Daywatch', tone: 'Light', accent: 'deep teal' },
  { value: 'eclipse', label: 'Eclipse', tone: 'Dark', accent: 'ice violet' },
] as const

export type Theme = (typeof themes)[number]['value']

/**
 * Accepts the name of a theme. Saved settings and links can also
 * say “sounding”, which means Nightwatch.
 */
export function readTheme(value: unknown): Theme | undefined {
  if (value === 'sounding') return 'nightwatch'
  return themes.find((theme) => theme.value === value)?.value
}

/** The layout of My Owned Items: places side by side, or the game's own list. */
export type Layout = 'places' | 'list'

/** The body on Equipment. The Character page says which one. */
export type Figure = 'man' | 'woman'

/** What a game page may ask the extension to remember. */
export type Choice = `layout-${Layout}` | `figure-${Figure}`

export interface Preferences {
  enabled: boolean
  redesign: boolean
  tools: boolean
  theme: Theme
  layout: Layout
  figure: Figure
}

export type Preference = keyof Preferences

export interface PreferencesStore {
  get(): Promise<Preferences>
  set<K extends Preference>(key: K, value: Preferences[K]): Promise<Preferences>
  watch(listener: () => void): () => void
}

export const defaults: Readonly<Preferences> = {
  enabled: true,
  redesign: true,
  tools: true,
  theme: 'nightwatch',
  layout: 'places',
  figure: 'man',
}
export const inactive: Readonly<Preferences> = {
  enabled: false,
  redesign: false,
  tools: false,
  theme: defaults.theme,
  layout: defaults.layout,
  figure: defaults.figure,
}

/**
 * The layout and the figure don't count. The page that changes one already shows it, and other tabs
 * keep theirs.
 */
export function sameInterface(a: Preferences, b: Preferences): boolean {
  return (
    a.enabled === b.enabled &&
    a.redesign === b.redesign &&
    a.tools === b.tools &&
    a.theme === b.theme
  )
}

export function readPreferences(raw: unknown): Preferences {
  if (raw === null) return { ...defaults }
  if (
    typeof raw !== 'object' ||
    !('enabled' in raw) ||
    typeof raw.enabled !== 'boolean' ||
    !('redesign' in raw) ||
    typeof raw.redesign !== 'boolean' ||
    !('tools' in raw) ||
    typeof raw.tools !== 'boolean'
  )
    return { ...inactive }
  // An older record lacks some of these. It keeps its switches and gets the defaults for the rest.
  const theme = ('theme' in raw && readTheme(raw.theme)) || defaults.theme
  const layout = 'layout' in raw && raw.layout === 'list' ? 'list' : defaults.layout
  const figure = 'figure' in raw && raw.figure === 'woman' ? 'woman' : defaults.figure
  return { enabled: raw.enabled, redesign: raw.redesign, tools: raw.tools, theme, layout, figure }
}
