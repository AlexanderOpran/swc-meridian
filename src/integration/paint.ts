/**
 * The game's pictures are lazy and hidden behind our screen, so they never load on their own. Set
 * one to load when its copy comes into view. It is the same single request.
 */
function awaken(art: HTMLImageElement, target: HTMLCanvasElement): () => void {
  if (art.complete || art.loading !== 'lazy' || typeof IntersectionObserver === 'undefined')
    return () => undefined
  const settle = () => {
    seen.disconnect()
    art.removeEventListener('load', settle)
    art.removeEventListener('error', settle)
    art.loading = 'lazy'
  }
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      seen.disconnect()
      art.addEventListener('load', settle, { once: true })
      art.addEventListener('error', settle, { once: true })
      art.loading = 'eager'
    },
    { rootMargin: '200px' },
  )
  seen.observe(target)
  return settle
}

/** Draw the game's picture on a canvas once it has loaded. Returns the cleanup. */
export function paintArt(
  art: HTMLImageElement | HTMLCanvasElement | null | undefined,
  target: HTMLCanvasElement,
  thumbnail = false,
): () => void {
  const draw = () => {
    if (!art) return
    const width = art instanceof HTMLImageElement ? art.naturalWidth : art.width
    const height = art instanceof HTMLImageElement ? art.naturalHeight : art.height
    const context = target.getContext('2d')
    if (!context || !width || !height) return
    const scale = thumbnail
      ? Math.min(1, 112 / Math.max(width, height))
      : Math.min(1, 960 / width, 640 / height)
    target.width = Math.max(1, Math.round(width * scale))
    target.height = Math.max(1, Math.round(height * scale))
    context.drawImage(art, 0, 0, target.width, target.height)
  }
  art?.addEventListener('load', draw, { once: true })
  if (!(art instanceof HTMLImageElement) || art.complete) draw()
  const rest = art instanceof HTMLImageElement ? awaken(art, target) : undefined
  return () => {
    art?.removeEventListener('load', draw)
    rest?.()
  }
}

export type Painter = (canvas: HTMLCanvasElement) => () => void

const painters = new WeakMap<HTMLImageElement, Map<string, Painter>>()
const blank: Painter = () => () => undefined

/** Returns the same painter for the same picture, so other updates don't repaint it. */
export function painterOf(art: HTMLImageElement | null, thumbnail = false): Painter {
  if (!art) return blank
  const known = painters.get(art) ?? new Map<string, Painter>()
  painters.set(art, known)
  const name = `${thumbnail} ${art.src}`
  const painter = known.get(name) ?? ((canvas) => paintArt(art, canvas, thumbnail))
  // Drop painters for older sources of this picture.
  for (const other of known.keys())
    if (other !== name && other.startsWith(String(thumbnail))) known.delete(other)
  known.set(name, painter)
  return painter
}
