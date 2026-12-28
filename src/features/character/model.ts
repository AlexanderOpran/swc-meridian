import type { Control, Notice } from '../../adapters/controls'
import type { PageLink } from '../../adapters/page-nav'
import type { Fact } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { Load } from '../screens/load'

export interface Skill {
  readonly name: string
  readonly level: number
  /** The game's hint about what the skill does. */
  readonly text: string
}

export interface SkillGroup {
  readonly name: string
  readonly skills: readonly Skill[]
}

/** The bar from this level to the next one, in the game's words. */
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
  /** Presses the game's link, because the game asks before it opens the page. */
  readonly assign: Control | null
}

/** A labeled line of the sheet, such as the ID. */
export interface Paper extends Fact {
  /** Empty if the game doesn't link the value. */
  readonly href: string
}

export interface Allegiance {
  readonly name: string
  readonly href: string
  readonly emblem: Painter | null
  readonly lines: readonly string[]
}

/** Something the player wrote, as plain text. Its formatting stays on the original page. */
export interface Writing {
  readonly title: string
  readonly lines: readonly string[]
  /** What the plain text leaves out, such as “pictures and links”. */
  readonly beyond: string
}

export interface CharacterModel extends Reading {
  readonly name: string
  readonly portrait: Painter | null
  readonly editPortrait: PageLink | null
  /** Sex and species, in the game's words. */
  readonly kind: string
  readonly faction: Allegiance | null
  readonly papers: readonly Paper[]
  readonly level: number
  readonly experience: Experience | null
  readonly health: Load | null
  readonly condition: Notice | null
  /** Lines without a label, exactly as on the page. */
  readonly notes: readonly string[]
  readonly points: Points | null
  /** Other points, such as respec points. */
  readonly spare: readonly Fact[]
  readonly groups: readonly SkillGroup[]
  readonly texts: readonly Writing[]
  readonly editProfile: PageLink | null
  /** Names of controls that are only on the original page. */
  readonly elsewhere: readonly string[]
}

/** The highest level on the sheet. The page doesn't say how high a level can get. */
export function best(groups: readonly SkillGroup[]): number {
  return Math.max(1, ...groups.flatMap(({ skills }) => skills.map(({ level }) => level)))
}

export const written = ({ lines, beyond }: Writing) => lines.length > 0 || beyond !== ''

/** Splits a name after each slash, where a long one may break. */
export const words = (name: string) => name.split(/(?<=\/)/u)

/** The place of a row on the screen, in pixels. */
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

/**
 * The row that an arrow key leads to, or -1. It goes by the places on the screen, because the number
 * of columns depends on the width of the window.
 */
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
    // Left and right stay in the line. Up and down take the next line, nearest column first.
    if (ahead < 1 || (dx && aside > start.height / 2)) continue
    const distance = ahead * 1000 + aside
    if (distance < nearest) [found, nearest] = [index, distance]
  }
  return found
}
