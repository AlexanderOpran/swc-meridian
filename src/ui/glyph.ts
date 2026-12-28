export const tones = ['teal', 'blue', 'iris', 'rose', 'mint', 'copper', 'sand', 'slate'] as const

/**
 * One solid mark on a 24-unit grid. The layers paint in this order with the
 * even-odd rule and share a light from the upper left. The lamp is dim at rest.
 */
export interface Glyph {
  tone: (typeof tones)[number]
  base: string
  shade: string
  light: string
  lamp: string
  /** Part of the lamp lies outside the silhouette, directly on the surface behind it. */
  flare?: true
}

export const layers = ['base', 'shade', 'light', 'lamp'] as const
