export const tones = ['teal', 'blue', 'iris', 'rose', 'mint', 'copper', 'sand', 'slate'] as const

/**
 * A filled icon on a 24-unit grid. Its layers are painted in this order with the
 * even-odd rule, and the lamp is dim at rest.
 */
export interface Glyph {
  tone: (typeof tones)[number]
  base: string
  shade: string
  light: string
  lamp: string
  /** Set when part of the lamp lies outside the shape, directly on the background. */
  flare?: true
}

export const layers = ['base', 'shade', 'light', 'lamp'] as const
