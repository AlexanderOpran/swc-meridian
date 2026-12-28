import type { ItemStatus } from './model'

export interface Gauge {
  percent: number
  /** True when the game itself warns about this value. */
  low: boolean
  /** Label and figures, when the game writes them as in “Armour: 7 / 7”. */
  label?: string
  reading?: string
}

const share = /^(?:(\p{L}[\p{L} ]{0,24}?)\s*:\s*)?(\d[\d,.]*)\s*\/\s*(\d[\d,.]*)$/u
const figure = (text = '') => Number(text.replaceAll(',', ''))

const words = (text: string) => text.toLowerCase().match(/\p{L}{4,}/gu) ?? []

/**
 * Read a share such as “18% charge” or “7 / 7” from a status line, or null when there is none. The
 * game decides what counts as low, so only its own warning sets `low`.
 */
export function readGauge(line: ItemStatus, all: readonly ItemStatus[]): Gauge | null {
  const [whole, label, now, full] = share.exec(line.text) ?? []
  const percent = whole
    ? (figure(now) / figure(full)) * 100
    : Number(/^(\d{1,3}(?:\.\d+)?)\s*%/.exec(line.text)?.[1] ?? NaN)
  if (!(percent <= 100)) return null
  const subject = new Set(words(line.text))
  return {
    percent,
    low: line.warning || all.some((s) => s.warning && words(s.text).some((w) => subject.has(w))),
    ...(label ? { label } : {}),
    ...(whole ? { reading: `${now} / ${full}` } : {}),
  }
}
