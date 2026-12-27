/** Eclipse uses filled, chamfered silhouettes. Keep the 24-unit viewBox even at 16px.
 * Draw the body with evenodd fill, etch the cut at 1.35 units, then fill the light. */
type Glyph = { body: string; cut: string; light: string }

const glyphs = {
  Ships: {
    body: 'M22 3l-1 5-6 6-1 5-6 3 1-6-4-1-2-4-2-2 5-3 5 1 6-3z',
    cut: 'M5 10l6-3m-2 9 6-2m-9-1 7-5',
    light: 'M15 7l4-1-1 3-4 2zM2 17l3-1-2 4H1z',
  },
  Vehicles: {
    body: 'M1 11l4-2 3-5h7l5 5 3 1.5V16h-1a4 4 0 0 0-8 0h-4a4 4 0 0 0-8 0H1zM9 16.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    cut: 'M5 9h15m-9-5v5m-6 7.5h2m10 0h2',
    light: 'M12 5h2.5l3 3H12zM2 11h3l-1 2H2z',
  },
  Items: {
    body: 'M2 8l3-3h3l1-2h6l1 2h3l3 3v9l-3 3H5l-3-3zM9 8v5h6V8z',
    cut: 'M2 10h7m6 0h7M6 5v5m12-5v5M6 14v2l1 1m11-3v2l-1 1',
    light: 'M10 9h4v3h-4zM8 5h8v1.5H8z',
  },
  Droids: {
    body: 'M6 5h8l2-3h2l-1 3 3 3v8l-3 3H7l-3-3V8zM1 10h2v5H1zm20 0h2v5h-2zM7 8v5h10V8zM8 20h8v2H8z',
    cut: 'M6 10h12m-8 6h4',
    light: 'M11 10.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0m5 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  },
  Stations: {
    body: 'M10 2h4l2 6 5 1 2 3-2 3-5 1-3 6h-2l-3-6-5-1-2-3 2-3 5-1zM12 8l-4 4 4 4 4-4z',
    cut: 'M4 9v6m16-6v6M1 12h7m8 0h7M8 8h8M8 16h8',
    light: 'M12 9.5l2.5 2.5-2.5 2.5L9.5 12zM1 11h3v2H1zm19 0h3v2h-3z',
  },
  Facilities: {
    body: 'M2 21V10l5-3v14zM9 21V5l3-3h4v19zm9 0V10l4 2v9z',
    cut: 'M11 8h3m-3 4h3m-3 4h3M4 13h3m11 2h2',
    light: 'M2 10l5-3v3l-5 3zM9 5l3-3h4v3z',
  },
  NPCs: {
    body: 'M6 7l3-4h6l3 4v4l-3 4H9l-3-4zM8 7v4h8V7zM2 21v-3l5-4 5 4 5-4 5 4v3z',
    cut: 'M5 9h3m8 0h3m-14 8 3 4m11-4-3 4',
    light: 'M9 8h6v2H9zM3 7h2v4H3zm16 0h2v4h-2z',
  },
  Creatures: {
    body: 'M12 10c3 0 8 5 8 8 0 2-1.6 3.5-4 3-3-1-5-1-8 0-2.4.5-4-1-4-3 0-3 5-8 8-8M2 6q6 1 5 6-6 1-5-6m20 0q-6 1-5 6 6 1 5-6M9 2l2 3v4q-5-1-2-7m6 0-2 3v4q5-1 2-7',
    cut: 'M10 14l2 2 2-2m-2 2v3',
    light: 'M9 2l2 3v4q-5-1-2-7m6 0-2 3v4q5-1 2-7',
  },
  'Raw Materials': {
    body: 'M8 7l5-6 4 5-3 15H9zM2 10l4-1 2 12-5-5zM19 9l3 2-1 6-5 4z',
    cut: 'M8 7l4 3 5-4m-5 4-1 11M2 10l5 5m10 2 5-6',
    light: 'M13 1l4 5-4 3zM2 10l4-1 1 5z',
  },
  'Room Travel': {
    body: 'M3 21V7l5-5h9l4 4v3h-3V7l-2-2H8v14h5v2zM11 11h5V8l7 5-7 5v-4h-5z',
    cut: 'M3 9h4m-4 7h4',
    light: 'M6 7l3-2v13l-3 3z',
  },
  Equipment: {
    body: 'M7 3h2l3 4 3-4h2l5 4v4l-3 2v6l-3 2H8l-3-2v-6l-3-2V7z',
    cut: 'M7 3 5 13m12-10 2 10M6 9l6 3 6-3m-6 3v5M5 17h14',
    light: 'M7 11l4 2v3l-4-2zm10 0-4 2v3l4-2z',
  },
  Party: {
    body: 'M12 2l5 10-5-2-5 2zM5.5 8 11 20l-5.5-2-5 2zm13 0 5 12-5-2-5.5 2z',
    cut: 'M9 10l3-3 3 3',
    light: 'M12 2l3 6-3-2-3 2z',
  },
  Character: {
    body: 'M7 7a5 5 0 1 1 10 0v2a5 5 0 0 1-10 0zM2 21v-3l5-4 5 3 5-3 5 4v3z',
    cut: 'M5 15l4 6m10-6-4 6',
    light: 'M7 6q1-5 6-4l-1 2q-2 0-3 2zM10 18h4l-1 3h-2z',
  },
  Faction: {
    body: 'M3 2h3v20H3zM7 4h15l-4 6 4 6H7zM13 6l-3 4 3 4 3-4z',
    cut: 'M3 6h3m-3 12h3M15 4l3 6-3 6',
    light: 'M13 7.5 15 10l-2 2.5L11 10zM3 2h3v3H3z',
  },
  Credits: {
    body: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M16 7H9l-2 2v6l2 2h7v-2h-6V9h6z',
    cut: 'M11 3v4m2 10v4',
    light: 'M12 11h6v2h-6zM6 5l3-2 1 2-3 2z',
  },
  Market: {
    body: 'M2 9l3-6h14l3 6v2h-3v10H5V11H2zM8 13v6h8v-6z',
    cut: 'M2 11h20M9 3l-2 8m8-8 2 8M9 16h6',
    light: 'M11 3h2l1 7h-4zM5 3h3l-2 7H2z',
  },
  Members: {
    body: 'M16 7a4 4 0 1 0-8 0v2a4 4 0 1 0 8 0zM5 21v-4l4-3h6l4 3v4zM6 6v5q-5 1-4-3 1-3 4-2m12 0v5q5 1 4-3-1-3-4-2M1 19v-4l4-2h2l-4 4v2zm22 0v-4l-4-2h-2l4 4v2z',
    cut: 'M9 14l3 4 3-4',
    light: 'M9 19h6v2H9z',
  },
  Rules: {
    body: 'M3 4h4l4 2v15l-4-2H3zm18 0h-4l-4 2v15l4-2h4z',
    cut: 'M5 9l3 1m-3 3 3 1m8 0 3-1',
    light: 'M15 4l4-1v9l-2-2-2 3z',
  },
  Community: {
    body: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    cut: 'M4 11h16M8 4q-4 9 3 16M14 4q5 7 0 16M3 17q11 0 18-9',
    light: 'M4 10Q-2 19 12 14T20 6Q30 11 11 17-6 22 4 10',
  },
  Chat: {
    body: 'M2 8l4-4h12l4 4v6l-4 4h-6l-6 4v-4l-4-4z',
    cut: 'M7 10v2m3-4v6m3-5v4m3-3v2',
    light: 'M18 7h2v3h-2zM4 13h2v2H4z',
  },
  Navigate: {
    body: 'M20 12a8 8 0 1 1-8-8V2a10 10 0 1 0 10 10zM20 4l-5 10-11 6 6-11z',
    cut: 'M10 9l5 5M3 12h2m7 7v2',
    light: 'M20 4l-5 9-4-4z',
  },
  Log: {
    body: 'M3 5l3-3h11l3 3v16H5l-2-2zM13 5l-1.5 4-3.5 1 3.5 1.5L13 15l1.5-3.5L18 10l-3.5-1z',
    cut: 'M6 2v15m-3 2 3-2h14M3 7h3m-3 5h3',
    light: 'M13 7l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM6 18h12v1.5H6z',
  },
  Menu: {
    body: 'M2 4h20l-3 4H2zM2 10h16l-3 4H2zM2 16h12l-3 4H2z',
    cut: 'M6 4v4m0 2v4m0 2v4',
    light: 'M14 20l7-7v7z',
  },
  Search: {
    body: 'M2 10a8 8 0 1 1 14.5 4.7l5.5 5.5-2 2-5.5-5.5A8 8 0 0 1 2 10m3 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
    cut: 'M16 18l2-2',
    light: 'M3 9q1-5 6-6v2Q6 6 5 9z',
  },
  Sort: {
    body: 'M2 5h11l-2 3H2zM2 11h9l-2 3H2zM2 17h7l-2 3H2zM16 4h3v11h4l-5.5 6L12 15h4z',
    cut: 'M16 8h3',
    light: 'M13 15h9l-4.5 5z',
  },
  Filter: {
    body: 'M2 5h20v3l-7 7v4l-6 2v-6L2 8z',
    cut: 'M2 8h20M9 15h6',
    light: 'M5 5h14l-2 2H7z',
  },
  Layout: {
    body: 'M3 7l3-3h4v16H3zM12 4h9v7h-9zm0 9h9v4l-3 3h-6z',
    cut: 'M5 8h3m-3 4h3',
    light: 'M12 4h9v7h-9z',
  },
  Inventory: {
    body: 'M12 2l9 5v10l-9 5-9-5V7z',
    cut: 'M3 7l9 5 9-5M12 12v10M7 5l10 4v4',
    light: 'M13 13l3-2v4l4-2v3l-7 4z',
  },
  Locations: {
    body: 'M12 2a7 7 0 0 0-7 7q0 4 7 11 7-7 7-11a7 7 0 0 0-7-7M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    cut: 'M5 9h4m6 0h4',
    light: 'M6 16q-8 4 6 4t6-4Q28 19 18 21H6Q-4 19 6 16',
  },
  Compare: {
    body: 'M10 4a8 8 0 0 0 0 16zM14 4a8 8 0 0 1 0 16z',
    cut: 'M14 9l4-5m-4 11 7-9m-6 14 7-9',
    light: 'M11 2h2v20h-2z',
  },
  Inspect: {
    body: 'M1 12Q12-4 23 12 12 28 1 12M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0',
    cut: 'M3 12h4m10 0h4',
    light: 'M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  },
  Overview: {
    body: 'M2 8l10-6 10 6-10 6zM2 11l10 6 10-6v3l-10 6-10-6z',
    cut: 'M7 5l10 6',
    light: 'M12 20l10-6v2l-10 6z',
  },
} as const satisfies Record<string, Glyph>

const catalog = new Map<string, Glyph>(Object.entries(glyphs))

export function eclipseGlyph(label: string): Glyph | undefined {
  return catalog.get(label)
}

// Color follows the station, never inventory condition or action selection.
export function stationColor(label: string) {
  switch (label) {
    case 'Room Travel':
    case 'Stations':
    case 'Chat':
    case 'Community':
      return 'teal'
    case 'Ships':
    case 'Vehicles':
    case 'Faction':
    case 'Log':
      return 'blue'
    case 'Equipment':
    case 'Creatures':
    case 'Facilities':
      return 'mint'
    case 'Character':
    case 'Droids':
    case 'Party':
    case 'NPCs':
      return 'rose'
    case 'Items':
    case 'Inventory':
    case 'Navigate':
      return 'iris'
    default:
      return 'neutral'
  }
}
