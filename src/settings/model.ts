export const themes = [
  { value: 'sounding', label: 'Sounding', tone: 'Dark', accent: 'sea glass' },
  { value: 'daywatch', label: 'Daywatch', tone: 'Light', accent: 'deep teal' },
  { value: 'eclipse', label: 'Eclipse', tone: 'Dark', accent: 'ice violet' },
] as const

export type Theme = (typeof themes)[number]['value']

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => theme.value === value)
}

export interface Preferences {
  enabled: boolean
  redesign: boolean
  tools: boolean
  theme: Theme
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
  theme: 'sounding',
}
export const inactive: Readonly<Preferences> = {
  enabled: false,
  redesign: false,
  tools: false,
  theme: defaults.theme,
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
  const theme = 'theme' in raw && isTheme(raw.theme) ? raw.theme : defaults.theme
  return { enabled: raw.enabled, redesign: raw.redesign, tools: raw.tools, theme }
}
