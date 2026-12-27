// These comparisons are folded by Vite. A page can never opt into a study.
export const fixtureBuild =
  import.meta.env.MODE === 'fixture' || import.meta.env.MODE === 'review-fixture'

export const reviewing =
  import.meta.env.MODE === 'review' || import.meta.env.MODE === 'review-fixture'

export const includeStudies =
  fixtureBuild || import.meta.env.MODE === 'test' || import.meta.env.MODE === 'development'
