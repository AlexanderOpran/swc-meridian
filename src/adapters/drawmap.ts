/** Readers for the game's maps, which are pictures placed at fixed pixel positions. */

/** Turns “32px” into 32. Any other unit gives NaN. */
export const pixels = (value: string) =>
  /^-?[\d.]+px$/u.test(value) ? Number.parseFloat(value) : NaN

/**
 * The picture of an element as a CSS `url()`, or an empty string. Accepts only https and this site.
 */
export function imageOf(element: HTMLElement): string {
  const source =
    element instanceof HTMLImageElement
      ? element.src
      : /^url\((["']?)([^"'()\\]+)\1\)$/u.exec(element.style.backgroundImage)?.[2]
  if (!source) return ''
  try {
    const { href, protocol, origin } = new URL(source, element.baseURI)
    const known = protocol === 'https:' || origin === element.ownerDocument.location.origin
    return known && !/["\\]/u.test(href) ? `url("${href}")` : ''
  } catch {
    return ''
  }
}
