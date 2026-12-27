// Three layers on a 24-unit plate. A broad hull reads at 18px, a single seam
// distinguishes the variant and a small lit facet catches the eye on focus.
export type Station = {
  outline: string
  seam: string
  light: string
}

const insignia = {
  Ships: {
    outline: 'M2 14l5-4 5-7 2 6 6 1 2 4-2 2-7 1-3 3H5l2-4H3z',
    seam: 'M7 10l5 2 2-3M7 16l5-4 7 1M9 16h4',
    light: 'M18 10h3l2 4h-3zM6 17l-3 3h2l2-3z',
  },
  Vehicles: {
    outline: 'M2 15v-4l5-2 2-4h7l3 5 3 2v3l-3 2H5z M3 20h5m8 0h5',
    seam: 'M7 9l12 1M2 12l5 2h10l4-2M6 17v2m12-2v2',
    light: 'M9 6h6l1 3H8zM3 11h3v2H3zm15 0h3v2h-3z',
  },
  Items: {
    outline: 'M3 6l3-2h12l3 2v12l-3 2H6l-3-2zM3 10h6m6 0h6M9 8h6v5H9z',
    seam: 'M7 4v4M17 4v4M7 12v5m10-5v5M3 16l4 4m14-4-4 4',
    light: 'M11 9h2v3h-2zM3 6h3v2H3zm15 0h3v2h-3z',
  },
  Droids: {
    outline: 'M5 10V7l3-4h8l3 4v3l-3 2H8z M7 12l-2 6 4 3h6l4-3-2-6 M4 13l-2 2v3m18-5 2 2v3',
    seam: 'M5 7h3m8 0h3M10 15h4l-1 3h-2z',
    light: 'M14 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M3 3h2v4H3z',
  },
  Stations: {
    outline: 'M10 3h4l1 5 6 2v3l-6 2-2 6h-2l-2-6-6-2v-3l6-2z',
    seam: 'M3 10l7 2h4l7-2M10 8l2-2 2 2M8 15h8',
    light: 'M11 8h2v4h-2zM1 10h2v3H1zm20 0h2v3h-2z',
  },
  Facilities: {
    outline: 'M2 20h20M4 20V9l4-2v9m0 4V4h8v16m0-10 4 2v8M10 4V2',
    seam: 'M11 8h2m-2 4h2M4 14h2m12 1h2',
    light: 'M11 16h2v4h-2zM4 9l4-2v3l-4 2z',
  },
  NPCs: {
    outline: 'M8 4h8l2 4-1 4-5 3-5-3-1-4z M3 21v-3l4-3 5 4 5-4 4 3v3',
    seam: 'M6 8h12M9 11h6M6 19l2 2m10-2-2 2',
    light: 'M8 8h8v2H8zM4 7h2v4H4zm14 0h2v4h-2z',
  },
  Creatures: {
    outline: 'M3 16l2-4 4-2 3-4 3 4 4 2 2 4-2 4-7-2-7 2z M3 4l3 4M21 4l-3 4',
    seam: 'M9 14l3-2 3 2M12 12v3',
    light: 'M7 2l3 3-2 2zM17 2l-3 3 2 2zM2 8l3 2-2 1zM22 8l-3 2 2 1z',
  },
  'Raw Materials': {
    outline: 'M3 10l6-6 8-1 5 8-5 9-9 1-6-5z',
    seam: 'M3 10l6 1 6-4 2-4M7 20l2-9m6-4 2 7-1 6m1-6 5-3',
    light: 'M4 10l5-6 6-1-2 4-4 3z',
  },
  'Room Travel': {
    outline: 'M3 20V8l5-5h8l5 5v12h-5V9l-2-2h-4L8 9v11z',
    seam: 'M3 10h5m8 0h5M4 16h3m10 0h3M12 21v-8',
    light: 'M12 10l-3 6 3-1 3 1z',
  },
  Equipment: {
    outline: 'M3 9l4-5h3l2 4 2-4h3l4 5-3 4v7H6v-7z',
    seam: 'M6 13l2-6m10 6-2-6M6 16h12m-6-8v8',
    light: 'M8 9l3 2v3l-3-1zm8 0-3 2v3l3-1zM10 17h4v2h-4z',
  },
  Party: {
    outline: 'M12 2l4 10-4-2-4 2zM5 10l4 10-4-2-4 2zm14 0 4 10-4-2-4 2z',
    seam: 'M5 5l2-2m10 0 2 2',
    light: 'M12 4l2 6-2-1-2 1zM11 14h2v6h-2z',
  },
  Character: {
    outline: 'M7 12V8l3-4h4l3 4v4l-3 4h-4zM3 21v-2l5-3m8 0 5 3v2',
    seam: 'M4 6v5h3m13-5v5h-3M8 17l4 4 4-4',
    light: 'M7 8h10l-2 3H9z',
  },
  Faction: {
    outline: 'M5 3v18M6 4h14l-3 5 3 5H6',
    seam: 'M2 21h7M8 5v8',
    light: 'M13 5l1 3 2 1-2 1-1 3-1-3-2-1 2-1z',
  },
  Credits: {
    outline: 'M12 2l8 5v10l-8 5-8-5V7z M15 8H9v8h6',
    seam: 'M7 12h6',
    light: 'M16 11h2v2h-2zM11 5h2v3h-2zm0 11h2v3h-2z',
  },
  Market: {
    outline: 'M4 4h16l2 6v2h-3v8H5v-8H2v-2z',
    seam: 'M8 5l-1 7m9-7 1 7M5 12h14M9 20v-5h6v5',
    light: 'M11 4h2v7h-2z',
  },
  Members: {
    outline: 'M9 3h6l2 4-2 5H9L7 7zM1 21v-4l5-3 6 4 6-4 5 3v4',
    seam: 'M4 6l-2 2 2 4m16-6 2 2-2 4',
    light: 'M8 7h8l-1 2H9z',
  },
  Rules: {
    outline: 'M5 3h12l2 2v16H5l-2-2V5zM7 3v18M3 17h16',
    seam: 'M10 8h5m-5 4h3',
    light: 'M14 3h3v6l-1.5-1L14 9z',
  },
  Community: {
    outline: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M5 7l13 11 M6 18 18 6',
    seam: 'M3 12h18',
    light: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  },
  Chat: {
    outline: 'M5 4h14l3 4v6l-3 3h-6l-6 4v-4H5l-3-3V8z',
    seam: 'M6 10v2m12-2v2M9 8v6m6-6v6',
    light: 'M11 6h2v10h-2z',
  },
  Navigate: {
    outline: 'M4 9a9 9 0 0 1 12-5m4 11a9 9 0 0 1-12 5M1.5 12H5m14 0h3.5M12 1.5V5m0 14v3.5',
    seam: 'M4 5l1 1m14 12 1 1',
    light: 'M20 4l-6 10-10 6 6-10zM12 10l-2 2 2 2 2-2z',
  },
  Log: {
    outline: 'M6 2h13l2 2v17H6a3 3 0 0 1-3-3V5z M3 18q0-3 3-3h15M7 2v13',
    seam: 'M7 18h10M3 6h3m-3 5h3',
    light: 'M14 4l1 3 3 1-3 1-1 4-1-4-3-1 3-1z',
  },
} as const satisfies Record<string, Station>

const catalog = new Map<string, Station>(Object.entries(insignia))

export function station(label: string): Station | undefined {
  return catalog.get(label)
}
