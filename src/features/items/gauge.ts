import type { ItemStatus } from './model'

export interface Gauge {
  percent: number
  /** The game warns about the very thing this line measures. */
  low: boolean
  /** What is measured and the figures themselves, where the game writes “Armour: 7 / 7”. */
  label?: string
  reading?: string
}

const share = /^(?:(\p{L}[\p{L} ]{0,24}?)\s*:\s*)?(\d[\d,.]*)\s*\/\s*(\d[\d,.]*)$/u
const figure = (text = '') => Number(text.replaceAll(',', ''))

const words = (text: string) => text.toLowerCase().match(/\p{L}{4,}/gu) ?? []

/**
 * A line such as “18% charge” or “7 / 7” already states a share of a whole, so it can be drawn as
 * one.
 * The threshold for “low” belongs to the game: only its own warning colors the bar.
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
