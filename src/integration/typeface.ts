import inter from '@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2?inline'
import type { Changes } from './dom'

let face: FontFace | undefined

/**
 * The typeface is ready before the first card is measured, so nothing moves again when it arrives.
 * It comes from the bundle as bytes and asks the page for nothing.
 */
export async function loadTypeface(): Promise<void> {
  if (face || typeof FontFace === 'undefined') return
  const bytes = Uint8Array.from(
    atob(inter.slice(inter.indexOf(',') + 1)),
    (sign) => sign.codePointAt(0) ?? 0,
  )
  face = await new FontFace('Meridian Inter', bytes, { weight: '100 900' }).load()
}

export function wearTypeface({ abort }: Changes): void {
  const worn = face
  if (!worn) return
  document.fonts.add(worn)
  abort.signal.addEventListener('abort', () => document.fonts.delete(worn), { once: true })
}
