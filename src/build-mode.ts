// Vite replaces these comparisons at build time, so a page can't turn on fixtures in a release.
export const fixtureBuild =
  import.meta.env.MODE === 'fixture' || import.meta.env.MODE === 'review-fixture'

export const reviewing =
  import.meta.env.MODE === 'review' || import.meta.env.MODE === 'review-fixture'

export const includeStudies =
  fixtureBuild || import.meta.env.MODE === 'test' || import.meta.env.MODE === 'development'
