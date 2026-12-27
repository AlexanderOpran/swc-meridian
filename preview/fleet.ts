const classes = [
  'Sable-class corvette',
  'Talon cargo hauler',
  'Vireo courier',
  'Breaker salvage tug',
  'Faros surveyor',
  'Onyx yacht',
]

const names = [
  'Aster Vale',
  'Gilded Meridian',
  'Pale Horizon',
  'A Weight of Stars',
  'Northern Atlas',
  'Silver Thread',
  'Keel of the Long December',
  'Second Sunrise',
  'An Even Lighter Sky',
  'Hearthwake',
  'Ember Quay',
  'Blue Noon',
  'The Distance Between Two Long-Forgotten Harbours at the Edge of the Outer Rim',
  'Quartet',
  'Redshift',
  'Winter Orchard',
  'Quiet Waters',
  'Sailing West',
  'Parhelion',
  'Glassbird',
  'Matilda',
  'ShipyardNineExperimentalRefitUnitWithoutAnyBreaks987654321',
  'The Night Watch',
  'After the Storm',
]
const systems = ['Terephon', 'Selonia', 'Dorin', 'Vandor', 'Brentaal', 'Mimban', 'Harvos', 'Aldar']
const loads = [368, 1224, 8, 149, 65, 12, 309, 820]
const conditions = [98, 100, 92, 48, 100, 100, 97, 87]
const statuses = [
  'Docked',
  'In transit',
  'Docked',
  'Hull damage',
  'Docked',
  'In orbit',
  'In orbit',
  'Docked',
]

export function fleet() {
  return names.map((name, i) => ({
    id: String(358672 + i),
    name,
    art: i % classes.length,
    model: classes[i % classes.length] ?? '',
    system: systems[i % systems.length] ?? '',
    position: `${8 + (i % 11)}, ${14 - (i % 13)}`,
    cargo: (loads[i % loads.length] ?? 0).toLocaleString('en-US') + ' t',
    hull: `${conditions[i % conditions.length]}/100`,
    status: statuses[i % statuses.length] ?? '',
    warning: statuses[i % statuses.length] === 'Hull damage',
    disabled: i === 9,
  }))
}
