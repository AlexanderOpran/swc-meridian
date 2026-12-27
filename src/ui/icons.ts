// Original 24-unit symbols. Share the same paths with inline decorations on verified links.
export const icons = {
  dock: 'M6 4h13l2 2v12l-2 2H5l-2-2V7l3-3Z M9 4v16 M16 9l-3 3 3 3',
  unfold: 'M6 4h13l2 2v12l-2 2H5l-2-2V7l3-3Z M9 4v16 M14 9l3 3-3 3',
  stations: 'M3 5h4l2 2h12M3 12h8m4 0h6M3 19h4l2-2h12',
  bearing: 'M15 2v3M2 15h3M8 20a8 8 0 1 0-4-10 M5 19l4-9 10-5-5 10z',
  manifest: 'M4 5h2m4 0h10M4 12h2m4 0h10M4 19h2m4 0h10',
  places:
    'M2 14c2-7 11-11 20-7M3 16c7-4 14-4 18 2M8 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  overview: 'M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z',
  inventory: 'm12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5v4',
  travel: 'M3 18c-2-2 2-7 8-10s10-4 11-2-2 6-7 9-9 5-12 3z M6 12a6 6 0 1 1 12 0 6 6 0 0 1-12 0',
  messages: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 7l9 6 9-6',
  log: 'M6 4a2 2 0 0 1 2-2h12v19H7a2 2 0 0 1-2-2V5z M5 19a2 2 0 0 1 2-2h13 M9 2v15 M12.5 7H17 M12.5 10H16',
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M16 16l5 5',
  filter:
    'M3 7h3m5 0h10M3 17h10m5 0h3 M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  compass: 'M12 3a9 9 0 1 0 9 9 M17 4l3-1-1 3-5 9-10 5 5-10z M10 10l4 4',
  warning:
    'M10.3 4a2 2 0 0 1 3.4 0l8 14a1.8 1.8 0 0 1-1.6 2.7H3.9A1.8 1.8 0 0 1 2.3 18z M12 9v5m0 3v.1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  down: 'm6 9 6 6 6-6',
  back: 'M21 12H3m7-7-7 7 7 7',
  close: 'M6 6l12 12m0-12L6 18',
  external: 'M6 18 18 6 M7 6h11v11',
  plus: 'M12 4v16M4 12h16',
  delete: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7',
  save: 'm4 12 5 5L20 6',
  download: 'M12 3v12m5-5-5 5-5-5M4 16v4h16v-4',
  private: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  compare: 'M4 4h6v16H4z M14 4h6v16h-6z',
  pin: 'm14 2 8 8m-2-2-6 7v4l-9-9h4l7-6M9 15l-6 6',
  edit: 'm4 16 13-13 4 4-13 13-5 1z M14 6l4 4',
  check: 'm5 12 4 4L19 6',
  tag: 'M3 4h8l10 10-7 7L3 10z M7 8h.1',
  transit: 'M3 13 21 3l-8 18-2-7z M11 14 21 3',
  orbit: 'M19 12a7 7 0 1 1-7-7m8 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
} as const

export type IconName = keyof typeof icons
