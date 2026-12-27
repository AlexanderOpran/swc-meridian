export const groups = ['Control', 'Personal inventory', 'Manage', 'Community'] as const

export type Group = (typeof groups)[number]

export interface Destination {
  group: Group
  label: string
  href: string
  current: boolean
}

export function quickLinks(links: Destination[]): Destination[] {
  const current = links.find((link) => link.current)
  const defaults =
    current?.group === 'Personal inventory'
      ? ['Ships', 'Vehicles', 'Items', 'Droids']
      : ['Room Travel', 'Equipment', 'Party', 'Items']
  // Keep the current activity in view even if it is normally in the directory.
  if (current && !defaults.includes(current.label)) defaults.splice(2, 1, current.label)
  return defaults.flatMap((label) => links.filter((link) => link.label === label))
}

export function directory(links: Destination[], query: string) {
  const words = query.toLowerCase().trim().split(/\s+/)
  return groups.flatMap((group) => {
    const matches = links.filter((link) => {
      if (link.group !== group) return false
      const text = (
        link.label +
        ' ' +
        group +
        (group === 'Control' ? ' position' : '')
      ).toLowerCase()
      return words.every((word) => text.includes(word))
    })
    return matches.length ? [{ group, matches }] : []
  })
}
