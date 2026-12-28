/** Symbols that only the ledger needs, on the 24-unit grid of the shared icons. */
export const marks = {
  // A ship's wheel
  pilot:
    'M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M12 2.500V10m0 4v7.500M2.5 12H10m4 0h7.500M5.3 5.300l2.1 2.100m9.2 9.2 2.1 2.100m0-13.4-2.1 2.100m-9.2 9.2-2.1 2.1',
  // Rank stripes
  commander: 'M5 10.5 12 5l7 5.500M5 15.5 12 10l7 5.500M5 20.5 12 15l7 5.5',
  // An arrow through a door
  board: 'M13.5 4H19a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5.5 M3 12h11m-4-4 4 4-4 4',
  // Three arrowheads
  squad:
    'm12 3 3.5 7.500L12 9l-3.5 1.500z m-6 10L9.5 20.5 6 19l-3.5 1.500z m12 0 3.5 7.500L18 19l-3.5 1.500z',
  // A person and a cross: nobody has the post
  vacant:
    'M13.5 7.500a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M2.500 20.500v-1.500a4.500 4.500 0 0 1 4.500-4.500h5a4.500 4.500 0 0 1 4.500 4.500v1.500 M17 7.500l5 5m0-5-5 5',
  // A place on a map
  course:
    'M12 21.500c-1.500 0-7-6.300-7-11.500a7 7 0 0 1 14 0c0 5.200-5.500 11.500-7 11.500z M14.500 10a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0',
} as const

export type MarkName = keyof typeof marks
