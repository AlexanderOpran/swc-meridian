import type { Side } from './model'

// Signs for the room types of the game's rules, on the same 24-unit grid as the action icons.
const rooms: Readonly<Record<string, string>> = {
  entrance: 'M14 4h5v16h-5 M4 12h10 M10 8l4 4-4 4',
  cockpit: 'M5 6v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V6 M12 15v5 M8.5 20h7',
  'command room': 'M4 4h16v10H4z M7.5 10.5l3-3 3 3 3-3 M12 14v6 M8 20h8',
  'docking bay': 'M12 3l4 8.5H8z M3 13v7h18v-7 M3 16h4.5l2 4 M21 16h-4.5l-2 4',
  'hangar bay': 'M3 20V10l9-6 9 6v10 M7 20v-8h10v8 M7 16h10',
  medical: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  storage: 'M4 12h8v8H4z M12 12h8v8h-8z M8 4h8v8H8z',
  training:
    'M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5 M12 12v.1',
  'taming pit':
    'M12 12.5c-3 0-5.5 2.8-5.5 5 0 3 3.5 2 5.5 2s5.5 1 5.5-2c0-2.2-2.5-5-5.5-5z M5 9.5v1.5 M9.5 5v2.5 M14.5 5v2.5 M19 9.5v1.5',
  'infantry bay': 'M5 10l7-6 7 6 M5 15l7-6 7 6 M5 20l7-6 7 6',
  security: 'M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6z M9 12l2.2 2.2L15.2 10',
  brig: 'M3 4h18 M3 20h18 M6 4v16 M10 4v16 M14 4v16 M18 4v16',
  workshop:
    'M20 7.5a5 5 0 0 1-6.6 5.7L7 19.6a1.8 1.8 0 0 1-2.6-2.6l6.4-6.4A5 5 0 0 1 16.5 4L13.8 6.7l.7 2.8 2.8.7z',
  'engine room':
    'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M12 12c-.5-3 .5-5.5 3.5-6.5 M12 12c2.9-1 5.5-.3 7 2.2 M12 12c-2.4 1.9-5 2.3-7.4.6 M12 12c.4 3-.5 5.3-2.8 7',
}

export const onward = 'M4 12h15 M13 6l6 6-6 6'

export const arrows: Readonly<Record<Side, string>> = {
  north: 'M12 20V5 M6 11l6-6 6 6',
  east: onward,
  south: 'M12 4v15 M6 13l6 6 6-6',
  west: 'M20 12H5 M11 6l-6 6 6 6',
}

/** Ignores what follows a slash, as in “Entrance/Exit”. Names given by players have no sign. */
export const roomSign = (name: string): string | undefined =>
  rooms[name.toLowerCase().replace(/\s*\/.*$/u, '')]
