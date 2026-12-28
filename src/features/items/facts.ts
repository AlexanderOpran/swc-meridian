import { readGauge } from './gauge'
import type { Item, ItemStatus } from './model'

export interface Fact {
  readonly label: string
  readonly line: ItemStatus
}

export interface Reading {
  readonly alerts: readonly ItemStatus[]
  /** The word for an item that is all right. A warning takes its place. */
  readonly condition: ItemStatus | undefined
  /** Measurements that the game puts in numbers. They explain the state, so they stay with it. */
  readonly measured: readonly ItemStatus[]
  /** Whatever else the status cell says, each under its own label. */
  readonly facts: readonly Fact[]
}

/** The game writes some facts as “Slot · Belt” or “Slot: Belt”. They already bring their label. */
const labelled = /^(\p{L}[\p{L} ]{1,18}?)\s*[·:]\s+(.+)$/u

/** Sort one status cell into its state and the facts beside it. Every view reads it this way. */
export function readStatus({ status }: Pick<Item, 'status'>): Reading {
  const alerts = status.filter((line) => line.warning)
  const measured = status.filter((line) => !line.warning && readGauge(line, status))
  const others = status.filter((line) => !line.warning && !measured.includes(line))
  // “Slot: Belt” names a fact. A state such as “Ready” stands alone.
  const condition = alerts.length ? undefined : others.find((line) => !labelled.test(line.text))
  return {
    alerts,
    condition,
    measured,
    facts: others
      .filter((line) => line !== condition)
      .map((line) => {
        const [, label, value] = labelled.exec(line.text) ?? []
        return { label: label ?? 'Status', line: value ? { ...line, text: value } : line }
      }),
  }
}
