/** How the player left the list. It is kept only until the page reloads. */
export const kept: {
  view: string
  grouped: boolean
  on: readonly string[]
  query: string
  pinned: { readonly key: number; readonly name: string } | null
} = { view: 'overview', grouped: true, on: [], query: '', pinned: null }
