import inter from '@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2?inline'
import type { Changes } from './dom'

let face: FontFace | undefined

/**
 * Loads Inter from the bundle, without a request. Cards are measured after that, so they don't
 * have to be laid out again when the typeface arrives.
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
