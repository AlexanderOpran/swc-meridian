import { paintPlaceholder } from '../placeholder'

export interface Sheet {
  name: string
  kind: string
  faction: string
  /** `mark` is a CSS class. Only the one for “Unharmed” has been seen on the real page. */
  condition: [word: string, mark: string]
  health: [now: number, max: number]
  level: number
  /** `now` and `span` count within this level, `total` and `next` from the start. */
  experience: { now: number; span: number; total: number; next: number }
  points: number
  respec: number
  created: string
  id: number
  /** A line that the adapter doesn't know. */
  extra?: string
  texts: 'none' | 'some' | 'long'
  groups: { name: string; mark: string; skills: [name: string, level: number, hint: string][] }[]
}

/** The real groups, names and order. The hints are reworded and the levels invented. */
const groups: Sheet['groups'] = [
  {
    name: 'General',
    mark: 'general',
    skills: [
      ['Strength', 2, 'You carry 30kg at level 0 and 20kg more with each level.It also adds HP.'],
      ['Dexterity', 3, 'Raises the chance to hit the target you aim at.'],
      ['Speed', 1, 'You walk 4 km/h at level 0 and 4 km/h faster with each level.'],
      ['Dodge', 1, 'You react faster and avoid damage more often.'],
      ['Projectile Weapons', 2, 'Raises damage and critical hits with hand-held beam weapons.'],
      ['Non Projectile Weapons', 0, 'Raises damage and critical hits with melee weapons.'],
    ],
  },
  {
    name: 'Social',
    mark: 'social',
    skills: [
      ['Medical Treatment', 1, 'You heal others and use medical items more efficiently.'],
      ['Diplomacy/Trading', 3, 'NPCs cost less to hire. Market prices improve with each level.'],
      ['Crafting/Slicing', 0, 'Counts when you craft and when you install or break a lock.'],
      ['Management', 0, "Raises your workers' output in construction, production and mining."],
      ['Perception', 2, 'Outdoors you see 4 squares plus one for each level.'],
      ['Stealth', 0, 'Hides you from sensors that are no stronger than your level.'],
    ],
  },
  {
    name: 'Science',
    mark: 'science',
    skills: [
      ['R&D Metallurgy', 0, 'Research on hull components.'],
      ['R&D Electronics', 0, 'Research on electronic components.'],
      ['R&D Engines', 1, 'Research on engine components. Also used to map hyperlanes.'],
      ['R&D Weapons', 0, 'Research on weapon components.'],
      ['Repair', 5, 'Counts when you repair or recycle something.'],
      ['Computer Operations', 2, 'You prospect faster and find deposits more often.'],
    ],
  },
  {
    name: 'Space',
    mark: 'space',
    skills: [
      [
        'Fighter/Freighter Piloting',
        4,
        'Fighters and freighters fly 5% faster with each level. After an aborted jump the hyperdrive is ready 5% sooner with each level.',
      ],
      ['Fighter/Freighter Combat', 2, 'Fighters and freighters hit more often.'],
      ['Capital Ship Piloting', 1, 'Capital ships fly 5% faster with each level.'],
      ['Capital Ship Combat', 0, 'Capital ships turn better in combat, to hit and to evade.'],
      ['Space Command', 0, 'Groups and NPCs do better in space combat, and so do garrisons.'],
    ],
  },
  {
    name: 'Ground',
    mark: 'ground',
    skills: [
      ['Vehicle Piloting', 2, 'Vehicles drive 5% faster with each level.'],
      ['Vehicle Combat', 0, 'Vehicles hit and evade more often.'],
      ['Infantry Command', 1, 'Each level lets you command one more personal squad.'],
      ['Vehicle Command', 0, 'Groups and NPCs do better in vehicle combat.'],
      ['Heavy Weapons', 0, 'Raises damage and critical hits with heavy weapons.'],
    ],
  },
]

export function sheet(scenario: string | null): Sheet {
  const base: Sheet = {
    name: 'Ilen Marsh',
    kind: 'Female Human',
    faction: 'Harbor Trust',
    condition: ['Unharmed', 'hp_unharmed'],
    health: [160, 160],
    level: 7,
    experience: { now: 1400, span: 7000, total: 22400, next: 28000 },
    points: 3,
    respec: 0,
    created: 'Y21 D204 (6Y 193D ago)',
    id: 40217,
    texts: 'some',
    groups,
  }
  if (scenario === 'new')
    return {
      ...base,
      name: 'Nell Ostrand',
      kind: 'Female Mirialan',
      faction: 'Freelance',
      health: [37, 37],
      level: 1,
      experience: { now: 0, span: 1000, total: 0, next: 1000 },
      points: 42,
      respec: 1,
      created: 'Y28 D32 (0Y 0D ago)',
      id: 40981,
      texts: 'none',
      groups: groups.map(({ name: group, mark, skills }) => ({
        name: group,
        mark,
        skills: skills.map(([name, , hint]) => [name, 0, hint]),
      })),
    }
  if (scenario === 'spent') return { ...base, points: 0 }
  // High levels, more than the sheet can show as single marks.
  if (scenario === 'skilled')
    return {
      ...base,
      level: 28,
      points: 0,
      groups: groups.map(({ name: group, mark, skills }) => ({
        name: group,
        mark,
        skills: skills.map(([name, level, hint], index) => [
          name,
          level * 3 + (index % 3 ? 1 : 0),
          hint,
        ]),
      })),
    }
  if (scenario === 'hurt')
    return {
      ...base,
      condition: ['Badly Wounded', 'hp_badly_wounded'],
      health: [22, 160],
      points: 1,
      extra: 'You are being treated until Y28 D33 06:20.',
    }
  if (scenario === 'long')
    return {
      ...base,
      name: 'Theodora-Wilhelmina Vandermeulen-Ashgrove Of The Outer Breakwater',
      faction: 'The Northern Survey And Mutual Harbor Assurance Trust Of Bellshore',
      health: [1204, 1980],
      condition: ['Wounded', 'hp_wounded'],
      level: 41,
      experience: { now: 26250, span: 41000, total: 846250, next: 861000 },
      points: 17,
      texts: 'long',
    }
  return base
}

/** The game shortens the amounts on the bar. The full ones are in its hint. */
export function short(amount: number): string {
  return amount < 1000 ? String(amount) : `${(amount / 1000).toFixed(1)}k`
}

/** The game escapes its hints twice. */
export function escaped(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll("'", '&#039;')
}

/** A neutral placeholder for a picture of the game. */
export function picture(size: number, index: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paintPlaceholder(canvas, index)
  return canvas.toDataURL()
}
