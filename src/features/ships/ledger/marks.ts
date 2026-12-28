/** Symbols that only holdings need, on the same 24-unit grid as the shared icons. */
export const marks = {
  // A helm. The pilot has it in hand.
  pilot:
    'M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M12 2.500V10m0 4v7.500M2.5 12H10m4 0h7.500M5.3 5.300l2.1 2.100m9.2 9.2 2.1 2.100m0-13.4-2.1 2.100m-9.2 9.2-2.1 2.1',
  // Rank stripes
  commander: 'M5 10.5 12 5l7 5.500M5 15.5 12 10l7 5.500M5 20.5 12 15l7 5.5',
  // A way in
  board: 'M13.5 4H19a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5.5 M3 12h11m-4-4 4 4-4 4',
  // Three in formation
  squad:
    'm12 3 3.5 7.500L12 9l-3.5 1.500z m-6 10L9.5 20.5 6 19l-3.5 1.500z m12 0 3.5 7.500L18 19l-3.5 1.500z',
  // A seat that nobody has taken
  vacant:
    'M20 12a8 8 0 0 1-.8 3.500M16.5 18.600A8 8 0 0 1 13 20M9.3 19.600a8 8 0 0 1-3-2M4.3 14.200a8 8 0 0 1 0-4.200M6.2 6.500a8 8 0 0 1 3-2.100M13 4a8 8 0 0 1 3.5 1.400M19.2 8.500A8 8 0 0 1 20 12',
} as const

export type MarkName = keyof typeof marks
