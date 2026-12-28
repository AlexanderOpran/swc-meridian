import type { PageLink } from '../../adapters/page-nav'
import type { Fact } from '../../adapters/swc'
import type { Painter } from '../../integration/paint'
import type { Reading } from '../../integration/screens'
import type { Figure } from '../../settings/model'
import type { Load } from '../screens/load'

/** One place on the body of an NPC. */
export interface Place {
  /** The game's code, as on Equipment. Zero for a place that Meridian doesn't know. */
  readonly code: number
  readonly name: string
  /** What is worn there. Empty for a free place. */
  readonly type: string
  readonly paint: Painter | null
  /** Why nothing can go there. Empty for a usable place. */
  readonly locked: string
}

export interface Npc {
  readonly key: number
  readonly name: string
  /** Race and job, such as “Human Rifleman”. */
  readonly kind: string
  readonly art: Painter | null
  readonly figure: Figure
  readonly places: readonly Place[]
  readonly weight: Load | null
  readonly volume: Load | null
  /** Other facts about the gear, such as armour. */
  readonly facts: readonly Fact[]
  /** Opens this NPC's own Equipment page. */
  readonly manage: PageLink | null
  readonly links: readonly PageLink[]
}

export interface NpcGroup {
  /** The page's own heading, such as “NPCs In Your Party”. */
  readonly name: string
  readonly npcs: readonly Npc[]
  /** The page's own words for an empty group. */
  readonly words: readonly string[]
}

export interface NpcsModel extends Reading {
  readonly groups: readonly NpcGroup[]
}

export const worn = ({ places }: Npc) => places.filter(({ type }) => type)
export const free = ({ places }: Npc) => places.filter(({ type, locked }) => !type && !locked)
export const locked = ({ places }: Npc) => places.filter((place) => place.locked)
