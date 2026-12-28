export interface Load {
  readonly now: number
  readonly max: number
}

export type Unit = 'kg' | 'm³'

const digits: Readonly<Record<Unit, number>> = { kg: 1, 'm³': 2 }

export function amount(value: number, unit: Unit): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: digits[unit] })
}

/** Removes rounding errors, so a load of exactly the maximum does not count as too much. */
export function clean(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

export function overBy(load: Load, change: number): number {
  return Math.max(0, clean(load.now + change - load.max))
}

export function share(value: number, max: number): number {
  return max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
}
