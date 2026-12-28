type Bounds = Pick<DOMRectReadOnly, 'top' | 'left' | 'bottom' | 'right'>

export const bearings = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const
export type Bearing = (typeof bearings)[number]

/**
 * The next item for an arrow key, by position on screen. Left and right pick the closest center in
 * the next column that overlaps. Up and down stay in the current column.
 */
export function neighbor<T extends { box: Bounds }>(
  origin: T,
  tiles: readonly T[],
  direction: Bearing,
): T | undefined {
  const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight'
  const forward = direction === 'ArrowDown' || direction === 'ArrowRight'
  const start = horizontal ? 'left' : 'top'
  const end = horizontal ? 'right' : 'bottom'
  const near = horizontal ? 'top' : 'left'
  const far = horizontal ? 'bottom' : 'right'
  const from = origin.box
  let best: T | undefined
  let gap = Infinity
  let offset = Infinity
  for (const tile of tiles) {
    const { box } = tile
    if (box.left >= box.right || box.top >= box.bottom) continue
    if (box[near] >= from[far] || box[far] <= from[near]) continue
    const distance = forward ? box[start] - from[end] : from[start] - box[end]
    if (distance < -0.5 || distance > gap + 0.5) continue
    const deviation = Math.abs(box[near] + box[far] - from[near] - from[far])
    if (distance >= gap - 0.5 && deviation >= offset) continue
    best = tile
    gap = distance
    offset = deviation
  }
  return best
}
