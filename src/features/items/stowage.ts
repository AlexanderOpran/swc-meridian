/** A place on the plan. Columns count from one. Places in a band start on the same line. */
export interface Berth {
  band: number
  column: number
  span: number
}

interface Cell {
  column: number
  row: number
  span: number
}

interface Plan {
  berths: Berth[]
  /** The heading owns its whole bay, so it can stay in view while the bay scrolls past. */
  headings: (Cell & { width: number })[]
  items: Cell[][]
}

const sum = (numbers: readonly number[]) => numbers.reduce((total, n) => total + n, 0)

// A heading costs a little less than half a card. Two short bands lose to one full band,
// and a crowded band loses to two that a player can scan.
const cost = { heading: 9, row: 20 }

/** The fewest rows that let these places stand side by side. */
function depth(counts: readonly number[], columns: number) {
  const most = Math.max(1, ...counts)
  for (let rows = 1; rows < most; rows++) {
    // An empty place still needs a column for its heading.
    if (sum(counts.map((n) => Math.max(1, Math.ceil(n / rows)))) <= columns) return rows
  }
  return most
}

/** The height of a plan in the units above. */
function extent(berths: readonly Berth[], counts: readonly number[]) {
  const bands: number[] = []
  berths.forEach(({ band, span }, index) => {
    bands[band] = Math.max(bands[band] ?? 1, Math.ceil((counts[index] ?? 0) / span))
  })
  return sum(bands.map((rows) => cost.heading + cost.row * rows))
}

/**
 * Stow places in their original order. Neighbors share a band when that saves
 * height, and every place keeps one unbroken block of columns.
 *
 * A player remembers where things are. One item that comes or goes never
 * moves the places around it, unless that saves more than a row of cards.
 */
export function stow(
  counts: readonly number[],
  columns: number,
  settled: readonly Berth[] = [],
): Berth[] {
  const best: { total: number; end: number; rows: number }[] = []
  for (let from = counts.length - 1; from >= 0; from--) {
    let choice = { total: Infinity, end: from + 1, rows: 1 }
    for (let end = from + 1; end <= Math.min(counts.length, from + columns); end++) {
      const rows = depth(counts.slice(from, end), columns)
      const total = cost.heading + cost.row * rows + (best[end]?.total ?? 0)
      if (total < choice.total) choice = { total, end, rows }
    }
    best[from] = choice
  }

  const berths: Berth[] = []
  for (let band = 0, from = 0; from < counts.length; band++) {
    const choice = best[from]
    if (!choice) break
    const group = counts.slice(from, choice.end)
    const spans = group.map((n) => Math.max(1, Math.ceil(n / choice.rows)))
    // A spare column goes to the deepest stack, never to a place it cannot shorten.
    for (let spare = columns - sum(spans); spare > 0; spare--) {
      const loads = group.map((n, i) => n / (spans[i] ?? 1))
      const deepest = Math.max(...loads)
      if (deepest <= 1) break
      const index = loads.indexOf(deepest)
      spans[index] = (spans[index] ?? 0) + 1
    }
    let column = 1
    for (const span of spans) {
      berths.push({ band, column, span })
      column += span
    }
    from = choice.end
  }
  const kept =
    settled.length === counts.length && extent(settled, counts) <= extent(berths, counts) + cost.row
  return kept ? [...settled] : berths
}

/**
 * Turn measured heights into grid lines. A long name or a meter only pushes
 * down the cards under it, never the neighboring column.
 */
export function arrange(
  places: readonly { heading: number; items: readonly number[] }[],
  columns: number,
  track: number,
  gap: number,
  settled?: readonly Berth[],
): Plan {
  const berths = stow(
    places.map(({ items }) => items.length),
    columns,
    settled,
  )
  const lines = (height: number) => Math.max(1, Math.ceil(height / track))
  const between = Math.round(gap / track)
  const plan: Plan = { berths, headings: [], items: [] }
  let band = -1
  let top = 1
  let floor = 1
  places.forEach((place, index) => {
    const berth = berths[index]
    if (!berth) return
    if (berth.band !== band) {
      band = berth.band
      top = floor
    }
    const shared = places.filter((_, i) => berths[i]?.band === band)
    const first = top + Math.max(...shared.map(({ heading }) => lines(heading)))
    const lanes = Array.from({ length: berth.span }, () => first)
    const cells = place.items.map((height, i) => {
      const lane = i % berth.span
      const row = lanes[lane] ?? first
      const span = lines(height)
      lanes[lane] = row + span + between
      return { column: berth.column + lane, row, span }
    })
    const end = Math.max(...lanes)
    plan.headings.push({ column: berth.column, row: top, span: end - top, width: berth.span })
    plan.items.push(cells)
    floor = Math.max(floor, end + between)
  })
  return plan
}
