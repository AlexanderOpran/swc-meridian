/** Readers for the maps that the game lays out of pictures with fixed places. */

export const pixels = (value: string) =>
  /^-?[\d.]+px$/u.test(value) ? Number.parseFloat(value) : NaN

/** Only a picture that the page itself shows, from the game or from this very site. */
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
