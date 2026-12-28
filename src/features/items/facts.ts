import { readGauge } from './gauge'
import type { Item, ItemStatus } from './model'

export interface Fact {
  readonly label: string
  readonly line: ItemStatus
}

export interface Reading {
  readonly alerts: readonly ItemStatus[]
  /** The state of an item without a warning, such as “Ready”. */
  readonly condition: ItemStatus | undefined
  /** Lines with numbers, such as a charge. They explain the state. */
  readonly measured: readonly ItemStatus[]
  /** All other lines of the status cell, each with its label. */
  readonly facts: readonly Fact[]
}

/** Matches facts that bring their own label, as in “Slot · Belt” or “Slot: Belt”. */
const labelled = /^(\p{L}[\p{L} ]{1,18}?)\s*[·:]\s+(.+)$/u

/** Split the lines of a status cell into warnings, condition, measurements and other facts. */
export function readStatus({ status }: Pick<Item, 'status'>): Reading {
  const alerts = status.filter((line) => line.warning)
  const measured = status.filter((line) => !line.warning && readGauge(line, status))
  const others = status.filter((line) => !line.warning && !measured.includes(line))
  // “Slot: Belt” is a fact. A line without a label, such as “Ready”, is the condition.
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
