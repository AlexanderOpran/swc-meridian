export const themes = [
  { value: 'nightwatch', label: 'Nightwatch', tone: 'Dark', accent: 'sea glass' },
  { value: 'daywatch', label: 'Daywatch', tone: 'Light', accent: 'deep teal' },
  { value: 'eclipse', label: 'Eclipse', tone: 'Dark', accent: 'ice violet' },
] as const

export type Theme = (typeof themes)[number]['value']

/** Accept a current theme, or the name Nightwatch had in earlier preferences and preview links. */
export function readTheme(value: unknown): Theme | undefined {
  if (value === 'sounding') return 'nightwatch'
  return themes.find((theme) => theme.value === value)?.value
}

/** How My Owned Items is laid out: places side by side, or the game's own order. */
export type Layout = 'places' | 'list'

export interface Preferences {
  enabled: boolean
  redesign: boolean
  tools: boolean
  theme: Theme
  layout: Layout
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
}
export const inactive: Readonly<Preferences> = {
  enabled: false,
  redesign: false,
  tools: false,
  theme: defaults.theme,
  layout: defaults.layout,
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
  // Pre-theme records keep their switches. Save the normalized record on the next change.
  const theme = ('theme' in raw && readTheme(raw.theme)) || defaults.theme
  const layout = 'layout' in raw && raw.layout === 'list' ? 'list' : defaults.layout
  return { enabled: raw.enabled, redesign: raw.redesign, tools: raw.tools, theme, layout }
}
