import type { Figure, Theme } from '../../settings/model'
import type { Area } from './model'

/**
 * The man and the woman of the Equipment screen, after the free characters by Quaternius (CC0). The
 * pictures are gray, and every theme colors them. Worn gear has pictures of its own on top.
 */
const pictures: Readonly<Record<string, string>> = import.meta.glob('./figures/*.webp', {
  query: '?inline',
  import: 'default',
  eager: true,
})

type Spot = readonly [x: number, y: number]
type Box = readonly [x: number, y: number, width: number, height: number]

interface Body {
  /** Where the line of each place ends. */
  readonly points: Partial<Record<Area, Spot>>
  readonly boxes: Readonly<Record<Layer, Box>>
}

/** From back to front, with the places that show each one. The figure itself has none. */
export const layers = [
  { name: 'cape', areas: ['cloak'] },
  { name: 'pack', areas: ['back'] },
  { name: 'plain', areas: [] },
  { name: 'legs', areas: ['legs'] },
  { name: 'chest', areas: ['chest'] },
  { name: 'belt', areas: ['belt'] },
  { name: 'straps', areas: ['back'] },
  { name: 'left', areas: ['left', 'left-dual'] },
  { name: 'right', areas: ['right', 'right-dual'] },
  { name: 'cloak', areas: ['cloak'] },
  { name: 'head', areas: ['head'] },
] as const satisfies readonly { name: string; areas: readonly Area[] }[]

type Layer = (typeof layers)[number]['name']

/** Daywatch has pictures with a softer light, because a bright edge is lost on white. */
export const picture = (figure: Figure, theme: Theme, layer: Layer) =>
  pictures[`./figures/${figure}-${theme === 'daywatch' ? 'light' : 'dark'}-${layer}.webp`]

export const bodies: Readonly<Record<Figure, Body>> = {
  man: {
    points: {
      head: [-17.7, 36.9],
      cloak: [-21.3, 86],
      back: [32.7, 88.9],
      chest: [27, 122.9],
      belt: [-26.2, 140.8],
      left: [-62.9, 200.8],
      'left-dual': [-66.3, 221.4],
      right: [60.6, 207.9],
      'right-dual': [61.1, 229.2],
      legs: [51.2, 238.3],
    },
    boxes: {
      cape: [-76.4, 83.1, 140.2, 242.5],
      pack: [-48.1, 68.3, 101.9, 101.9],
      plain: [-68.6, 10.4, 137.7, 379.4],
      legs: [-43.6, 159.6, 105.2, 144.7],
      chest: [-39.5, 58.9, 110.1, 130.7],
      belt: [-29.2, 127.5, 66.2, 26.7],
      straps: [-29.6, 77.4, 68.2, 71.1],
      left: [-75.2, 145.6, 40.3, 70.3],
      right: [37.8, 153.4, 33.3, 70.3],
      cloak: [-24.7, 10.4, 64.5, 63.3],
      head: [-11.1, 26.8, 36.2, 14],
    },
  },
  woman: {
    points: {
      head: [-20.3, 65.3],
      cloak: [-12.7, 104.8],
      back: [20.2, 107],
      chest: [25.2, 137],
      belt: [-21.9, 164.3],
      left: [-51.4, 199.2],
      'left-dual': [-53.9, 215.6],
      right: [46.7, 205.7],
      'right-dual': [46.6, 222.8],
      legs: [42.6, 237.4],
    },
    boxes: {
      cape: [-68.4, 101.6, 117.5, 236.7],
      pack: [-42.1, 86.8, 85.5, 101.1],
      plain: [-55.7, 30.5, 112.2, 359.6],
      legs: [-44.2, 181.4, 97.8, 120.4],
      chest: [-37.6, 87.6, 93.3, 116.7],
      belt: [-24.9, 152.2, 53, 24.2],
      straps: [-24.9, 97.9, 54.3, 69.5],
      left: [-61.4, 157.5, 32.9, 55.9],
      right: [27.3, 163.7, 25.5, 56.7],
      cloak: [-27.3, 30.5, 65.3, 78.9],
      head: [-12.1, 54.8, 35.3, 13.2],
    },
  },
}
