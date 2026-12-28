/** How the player left the board. It lasts as long as this page and is never stored. */
export const kept: {
  view: string
  grouped: boolean
  on: readonly string[]
  query: string
  pinned: { readonly key: number; readonly name: string } | null
} = { view: 'overview', grouped: true, on: [], query: '', pinned: null }
