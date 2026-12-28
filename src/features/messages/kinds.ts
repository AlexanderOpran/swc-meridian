/** Signs for the event categories of the game, solid shapes on a 24-unit grid. */
const signs = {
  star: 'M12 1.500l3 7.5 7.5 3-7.5 3-3 7.5-3-7.5-7.5-3 7.5-3z',
  chip: 'M2.5 5.500h19v13h-19zM6 9v6h5.500V9z',
  person:
    'M12 2.500a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.200zM3.5 21.500c0-5 3.6-8 8.5-8s8.5 3 8.5 8z',
  needle: 'M21.5 2.5 14.5 21.500l-3.7-8.3-8.3-3.700z',
  shield: 'M12 2l8.5 3v6.500c0 5.5-3.7 9-8.5 11-4.8-2-8.5-5.5-8.5-11V5z',
  crate: 'M2.5 4h19v5.500h-19zM4.5 11.500h15v9h-15zM9.5 13.500v2.500h5v-2.500z',
  nut: 'M7 3.500h10l5 8.5-5 8.500H7L2 12zM12 8.400a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.200z',
  flag: 'M4 2h3v20H4zM9 3.500h12l-4 4.5 4 4.500H9z',
  note: 'M3 3.500h18v13H11l-5 5v-5H3z',
} as const

const families: readonly (readonly [RegExp, keyof typeof signs])[] = [
  [/^(?:xp|cp|training|force)\b/iu, 'star'],
  [/^(?:credit|market|vendor)\b/iu, 'chip'],
  [/^(?:npc|member|garrison)\b/iu, 'person'],
  [/^(?:travel|cockpit|galaxy)\b/iu, 'needle'],
  [/^(?:combat|hp|action|iff)\b/iu, 'shield'],
  [/^(?:inventory|datacard)\b/iu, 'crate'],
  [/^(?:production|construction|facility|mining|prospecting|recycling|refining|repair)\b/iu, 'nut'],
  [/^(?:faction|quest)\b/iu, 'flag'],
  [/^(?:general|account|forum)\b/iu, 'note'],
]

/** The path for a category, or an empty text for one that has no sign yet. */
export function signOf(kind: string): string {
  const family = families.find(([pattern]) => pattern.test(kind))
  return family ? signs[family[1]] : ''
}
