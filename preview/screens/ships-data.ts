type Load = readonly [now: number, max: number]
type At = readonly [x: number, y: number]

/** Invented ships. Only their structure follows the game. */
export interface Craft {
  id: string
  name: string
  type: string
  typeId: number
  info: string
  commander: string
  pilot: string
  place: {
    sector: string
    system: [name: string, at: At]
    planet?: [name: string, at: At]
    air?: At
    /** The ship or station in which it is docked, and the room. */
    inside?: [type: string, name: string, room: string]
  }
  hull: Load
  shields: Load
  ionic: Load
  /** Labelled lines that only some kinds of property have. */
  facts: readonly (readonly [label: string, value: string])[]
  access: string
  protected: boolean
  tag: string
}

/** The character in this account. */
export const self = 'Ilen Marsh'
export const people = [self, 'Tovi Arden', 'Sera Quill', 'Bram Holt', 'Nell Ostrand']
export const tags = ['Convoy', 'For sale']
export const access = ['Crewlist Only', 'Crewlist And Faction', 'All', 'All Except Enemies']

const limits = {
  Courier: [220, 140, 90],
  'Survey vessel': [410, 260, 180],
  Freighter: [1860, 320, 240],
  Tug: [540, 0, 200],
  Shuttle: [180, 60, 70],
} satisfies Record<string, [number, number, number]>
type Type = keyof typeof limits
const kinds: readonly Type[] = ['Courier', 'Survey vessel', 'Freighter', 'Tug', 'Shuttle']

const ember: Craft['place'] = {
  sector: 'Tessaly',
  system: ['Aster Vale', [-3, 41]],
  planet: ['Ember Quay', [12, 7]],
}
const berths = {
  ground: { ...ember, air: [4, 11] },
  coast: { ...ember, air: [5, 11] },
  orbit: ember,
  yard: {
    sector: 'Tessaly',
    system: ['Aster Vale', [-3, 41]],
    inside: ['Shipyard', 'Kestrel Yard', 'Docking Bay 2'],
  },
  far: { sector: 'Lower Mere', system: ['Farwater', [88, -120]], planet: ['Bellshore', [3, 9]] },
  deep: { sector: 'Lower Mere', system: ['Silver Thread', [104, -96]] },
} satisfies Record<string, Craft['place']>

export interface Extra extends Partial<
  Pick<Craft, 'info' | 'facts' | 'access' | 'protected' | 'tag'>
> {
  hull?: number
  shields?: number
  ionic?: number
}

export function craft(
  id: number,
  name: string,
  type: string,
  place: Craft['place'],
  [commander, pilot]: readonly [string, string],
  { hull, shields, ionic, ...rest }: Extra = {},
  [plates, field, cells]: readonly [number, number, number] = limits[type as Type] ?? [0, 0, 0],
): Craft {
  return {
    id: String(id),
    name,
    type,
    typeId: kinds.indexOf(type as Type) + 1,
    info: '',
    commander,
    pilot,
    place,
    hull: [hull ?? plates, plates],
    shields: [shields ?? field, field],
    ionic: [ionic ?? cells, cells],
    facts: [],
    access: '',
    protected: false,
    tag: '',
    ...rest,
  }
}

const known: readonly Craft[] = [
  craft(47300, 'Morning Tern', 'Courier', berths.ground, [self, self], {
    access: 'Crewlist',
    info: 'Mail run, back before the tide',
  }),
  craft(47301, 'Patient Heron', 'Freighter', berths.coast, ['Tovi Arden', ''], {
    hull: 1312,
    shields: 0,
    tag: 'Convoy',
  }),
  craft(47302, 'Long Tide', 'Courier', berths.yard, [self, 'Sera Quill'], { access: 'Crewlist' }),
  craft(47303, 'Stubborn Anchor', 'Tug', berths.yard, ['Bram Holt', 'Bram Holt'], {
    hull: 488,
    tag: 'Convoy',
  }),
  craft(47304, 'Second Breakfast', 'Shuttle', berths.ground, [self, 'Sera Quill'], { shields: 44 }),
  craft(47305, 'Glass Sounding', 'Survey vessel', berths.far, ['Nell Ostrand', 'Nell Ostrand'], {
    access: 'All',
  }),
  craft(47306, 'Ninth Lantern', 'Shuttle', berths.deep, ['', ''], { ionic: 0, tag: 'For sale' }),
  craft(47307, 'Kindly Weather', 'Freighter', berths.deep, ['Tovi Arden', 'Tovi Arden'], {
    protected: true,
  }),
  craft(47308, 'Low Bell', 'Survey vessel', berths.orbit, [self, 'Nell Ostrand']),
]

const longNames = [
  'The Slow Correspondence Between Two Harbors That N',
  'SurveyPrototypeWithoutAnyBreaksInItsRegisteredName',
  'Remainder of a Winter Spent Waiting at Bellshore',
]
const places = [berths.far, berths.deep, berths.yard, berths.orbit]

function many(): Craft[] {
  return Array.from({ length: 91 }, (_, index) => {
    const type = kinds[(index * 3) % kinds.length] ?? 'Tug'
    const lost =
      index % 11 === 4
        ? { shields: 0, ...(index === 4 ? { hull: 9, ionic: 0 } : {}) }
        : index % 13 === 7
          ? { hull: 41, ionic: 0 }
          : {}
    return craft(
      48000 + index,
      longNames[index % 31] ?? `${type} ${index + 11}`,
      type,
      places[Math.floor(index / 24)] ?? berths.far,
      [people[index % 5] ?? self, index % 9 === 6 ? '' : (people[(index * 2) % 5] ?? self)],
      lost,
    )
  })
}

export function fleet(scenario: string | null): Craft[] {
  if (scenario === 'empty') return []
  if (scenario === 'one') return known.slice(0, 1)
  if (scenario === 'few') return known.slice(0, 3)
  return scenario === 'dense' ? [...known, ...many()] : [...known]
}
/** The number of ships on all pages of the dense case. */
export const total = 137
