import { illustration } from '../equipment'

type Art = Parameters<typeof illustration>[0]

export interface Card {
  id: string
  name: string
  art: Art
  /** Units that the datacard still allows. */
  left: number
  /** Minutes per unit with twelve workers. Only this invented page needs them. */
  pace: number
  /** Kilograms per unit. */
  needs: Record<string, number>
}

export interface Job {
  id: string
  card: Card
  quantity: number
  workers: number
  /** Percent. A project that has begun has already taken its materials. */
  share: number
  begun: boolean
}

export type State = 'running' | 'paused' | 'halted' | 'aborting' | 'idle'

export interface Works {
  state: State
  stock: Record<string, number>
  /** Held, but not in the list of materials on the page. */
  hidden?: string
  jobs: Job[]
}

/** The invented page stands still at this moment: Year 28 Day 32, 12:46. */
const clock = (32 * 24 + 12) * 60 + 46

export function date(minutes: number, year = true): string {
  const total = clock + minutes
  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(Math.floor((total % 1440) / 60))}:${pad(total % 60)}`
  return `${year ? 'Year 28 ' : ''}Day ${Math.floor(total / 1440)}, ${time}`
}

export function span(minutes: number): string {
  const parts: [number, string][] = [
    [Math.floor(minutes / 1440), minutes < 2880 ? 'day' : 'days'],
    [Math.floor((minutes % 1440) / 60), 'h'],
    [minutes % 60, 'min'],
  ]
  return parts
    .filter(([amount]) => amount)
    .slice(0, 2)
    .map((part) => part.join(' '))
    .join(' ')
}

export const crew = 40
export const limit = 20
export const largest = 48

type CardRow = [id: string, name: string, art: Art, left: number, pace: number, needs: string]

const rows: CardRow[] = [
  ['lantern', 'Storm lantern', 'beacon', 76, 172.8, 'Ferrite 6, Silica 5, Copper 2, Resin 0.5'],
  ['beacon', 'Survey beacon', 'scanner', 120, 46.5, 'Ferrite 8, Silica 4, Copper 3, Resin 1'],
  ['pack', 'Field pack', 'carryCase', 40, 31.7, 'Ferrite 3, Resin 8'],
  ['lamp', 'Harbor lamp', 'cell', 200, 73, 'Ferrite 10, Silica 6, Copper 2, Resin 0.5'],
  ['gauntlet', 'Work gauntlet', 'gauntlet', 30, 50, 'Ferrite 20, Silica 2, Copper 3, Resin 1'],
  ['mask', 'Rebreather', 'respirator', 9, 64, 'Silica 1, Copper 1, Resin 3'],
]

const many: CardRow[] = [
  [
    'sea',
    'Open water signal lantern with spare lens',
    'beacon',
    90,
    70,
    'Ferrite 6, Silica 5, Cobalt 1',
  ],
  ['pier', 'Pier light, second series', 'cell', 90, 44, 'Ferrite 4, Copper 2, Lead 1'],
  [
    'cold',
    'DockworkerColdWeatherRepairPrototypeAssemblyNumber028',
    'gauntlet',
    90,
    58,
    'Ferrite 9, Silica 2, Copper 3, Resin 1, Cobalt 1, Lead 2',
  ],
  ['deep', 'Deepwell survey beacon', 'scanner', 90, 39, 'Silica 4, Copper 3, Resin 1'],
]

function readCard([id, name, art, left, pace, needs]: CardRow): Card {
  return {
    id,
    name,
    art,
    left,
    pace,
    needs: Object.fromEntries(
      needs.split(', ').map((need) => {
        const [material = '', amount] = need.split(' ')
        return [material, Number(amount)]
      }),
    ),
  }
}

export const cards = (scenario: string | null): Card[] =>
  (scenario === 'dense' ? [...rows, ...many] : rows).map(readCard)

export function takes(job: Pick<Job, 'card' | 'quantity' | 'workers'>): number {
  return Math.round((job.quantity * job.card.pace * 12) / Math.max(1, job.workers))
}
export const remaining = (job: Job) => Math.round((takes(job) * (100 - job.share)) / 100)

export function needs({ card, quantity }: Pick<Job, 'card' | 'quantity'>) {
  return Object.entries(card.needs).map(([name, amount]) => ({ name, amount: amount * quantity }))
}
export const lacking = (job: Job, stock: Record<string, number>) =>
  needs(job).find(({ name, amount }) => amount > (stock[name] ?? 0))

type JobRow = [card: string, quantity: number, workers: number, share?: number]

export function works(scenario: string | null, list: Card[]): Works {
  const jobs = (all: JobRow[]) =>
    all.flatMap(([id, quantity, workers, share], index): Job[] => {
      const card = list.find((candidate) => candidate.id === id)
      const begun = share !== undefined
      return card ? [{ id: `job-${index}`, card, quantity, workers, share: share ?? 0, begun }] : []
    })
  const stock = { Copper: 380, Ferrite: 1240, Resin: 210, Silica: 640 }
  if (scenario === 'empty') return { state: 'idle', stock, jobs: [] }
  if (scenario === 'halted')
    return {
      state: 'halted',
      stock: { ...stock, Ferrite: 350 },
      jobs: jobs([
        ['lamp', 48, 16],
        ['pack', 12, 8],
        ['beacon', 30, 12],
        ['mask', 9, 6],
      ]),
    }
  if (scenario === 'dense')
    return {
      state: 'running',
      stock: { Cobalt: 118, Copper: 1290, Ferrite: 3150, Lead: 260, Resin: 640, Silica: 2380 },
      jobs: jobs([
        ['sea', 48, 22, 18],
        ['pier', 24, 12],
        ['cold', 12, 9],
        ['beacon', 48, 16],
        ['deep', 36, 12],
        ['pack', 12, 8],
        ['lamp', 48, 16],
        ['mask', 9, 6],
        ['sea', 24, 14],
        ['pier', 48, 20],
        ['deep', 24, 10],
        ['gauntlet', 30, 12],
        ['cold', 6, 9],
        ['lantern', 24, 14],
        ['pack', 24, 8],
        ['beacon', 36, 12],
        ['pier', 12, 8],
        ['sea', 12, 14],
        ['deep', 48, 18],
        ['lamp', 24, 10],
      ]),
    }
  return {
    state: 'running',
    ...(scenario === 'unlisted'
      ? { stock: { ...stock, Ferrite: 1840 }, hidden: 'Copper' }
      : { stock }),
    jobs: jobs([
      ['lantern', 24, 14, 64],
      ['beacon', 40, 12],
      ['pack', 12, 8],
      ['lamp', 48, 16],
      ['gauntlet', 30, 12],
    ]),
  }
}
