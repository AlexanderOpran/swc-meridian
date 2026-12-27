/** Paint only an already displayed asset. No clone, new request or pixel readback. */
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
  return () => art?.removeEventListener('load', draw)
}
