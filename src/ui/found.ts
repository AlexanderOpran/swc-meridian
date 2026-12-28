export interface Piece {
  readonly text: string
  readonly hit: boolean
}

/** Splits a text at the words of the search, to mark them. */
export function pieces(text: string, query: string): Piece[] {
  const words = (query.toLowerCase().match(/\S+/gu) ?? [])
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`))
  if (!words.length) return [{ text, hit: false }]
  // Splitting by a group puts the matches at the odd positions.
  return text
    .split(new RegExp(`(${words.join('|')})`, 'giu'))
    .map((piece, index) => ({ text: piece, hit: index % 2 === 1 }))
    .filter((piece) => piece.text)
}
