import type { Control, Notice } from '../../adapters/controls'
import type { PageLink } from '../../adapters/page-nav'
import type { Fact } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { Load } from '../screens/load'

export interface Skill {
  readonly name: string
  readonly level: number
  /** What the game's own hint says that it does. */
  readonly text: string
}

export interface SkillGroup {
  readonly name: string
  readonly skills: readonly Skill[]
}

/** The bar runs from this level to the next one. Its words are the game's. */
export interface Experience {
  readonly load: Load
  /** “5,600 XP To Level 8”, or what the bar itself says. */
  readonly text: string
  /** “22,400 / 28,000 XP”. */
  readonly total: string
  /** The level at the end of the bar, when the game names it. */
  readonly next: string
}

export interface Points {
  readonly count: number
  /** The game asks before it goes on, so this presses its link. */
  readonly assign: Control | null
}

/** A line of the sheet. One that the game links leads there from here as well. */
export interface Paper extends Fact {
  readonly href: string
}

export interface Allegiance {
  readonly name: string
  readonly href: string
  readonly emblem: Painter | null
  readonly lines: readonly string[]
}

/** Something the player wrote. The words only: how they look stays on the original page. */
export interface Writing {
  readonly title: string
  readonly lines: readonly string[]
  /** What the words leave out, such as “pictures and links”. */
  readonly beyond: string
}

export interface CharacterModel extends Reading {
  readonly name: string
  readonly portrait: Painter | null
  readonly editPortrait: PageLink | null
  /** Sex and species, as the game puts them. */
  readonly kind: string
  readonly faction: Allegiance | null
  readonly papers: readonly Paper[]
  readonly level: number
  readonly experience: Experience | null
  readonly health: Load | null
  readonly condition: Notice | null
  /** Lines without a label, exactly as the game wrote them. */
  readonly notes: readonly string[]
  readonly points: Points | null
  /** Points of another kind. */
  readonly spare: readonly Fact[]
  readonly groups: readonly SkillGroup[]
  readonly texts: readonly Writing[]
  readonly editProfile: PageLink | null
  /** Controls that stay on the original page, by name. */
  readonly elsewhere: readonly string[]
}

/** The page names no highest level, so a skill is measured against the best one on the sheet. */
export function best(groups: readonly SkillGroup[]): number {
  return Math.max(1, ...groups.flatMap(({ skills }) => skills.map(({ level }) => level)))
}

export const written = ({ lines, beyond }: Writing) => lines.length > 0 || beyond !== ''

/** Long names break after the slash, never inside a word. */
export const words = (name: string) => name.split(/(?<=\/)/u)

export interface Spot {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
const arrows: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** The sheet folds on narrow windows. The arrow keys follow what the eye sees, not a row count. */
export function neighbor(spots: readonly Spot[], from: number, key: string): number {
  if (key === 'Home') return 0
  if (key === 'End') return spots.length - 1
  const [dx, dy] = arrows[key] ?? [0, 0]
  const start = spots[from]
  if (!start || (!dx && !dy)) return -1
  let found = -1
  let nearest = Infinity
  for (const [index, spot] of spots.entries()) {
    const across = spot.x + spot.width / 2 - start.x - start.width / 2
    const down = spot.y + spot.height / 2 - start.y - start.height / 2
    const ahead = across * dx + down * dy
    const aside = Math.abs(across * dy) + Math.abs(down * dx)
    // Sideways stays on the row. Up and down prefer the column and take the next row in any case.
    if (ahead < 1 || (dx && aside > start.height / 2)) continue
    const distance = ahead * 1000 + aside
    if (distance < nearest) [found, nearest] = [index, distance]
  }
  return found
}
