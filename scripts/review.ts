import { watch } from 'node:fs'
import { access, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'wxt'

import { installReviewLoader } from './review-browser.ts'
import { refreshReview } from './refresh.ts'

// WXT's development mode reloads matching tabs. This build updates the interface in place, and only
// through the approved session.
const fixture = process.argv.includes('--fixture')
const refresh = process.argv.includes('--refresh')
const once = process.argv.includes('--once')
if (fixture && refresh) throw new Error('Fixtures never attach to a live tab.')
const folder = fixture ? 'chrome-mv3-review-fixture' : 'chrome-mv3-dev'
async function compile() {
  const revision = new Date().toISOString()
  process.env.MERIDIAN_REVIEW_ID = revision
  await build({
    mode: fixture ? 'review-fixture' : 'review',
    browser: 'chrome',
    manifestVersion: 3,
    webExt: { disabled: true },
    outDirTemplate: folder,
  })
  const directory = path.resolve('.output', folder)
  await access(path.join(directory, 'manifest.json'))
  await access(path.join(directory, 'content-scripts', 'content.js'))
  const files = '"content-scripts/content.js", "revision.txt"'
  const loader = `(${installReviewLoader.toString()})(...[${files}].map((file) => chrome.runtime.getURL(file)));\n`
  await writeFile(path.join(directory, 'review-loader.js'), loader)
  await writeFile(path.join(directory, 'revision.txt'), revision)
  console.log(`Unpacked development extension: ${directory}`)
  console.log(`Review build ready. ${revision}`)
  if (refresh) {
    if (!refreshReview(revision) && once) process.exitCode = 1
  } else if (!fixture)
    console.log(
      'Use pnpm run live:refresh on the shared Items or Equipment tab to apply this build.',
    )
}

await compile()
if (!once) {
  let timer: NodeJS.Timeout | undefined
  let pending = Promise.resolve()
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      pending = pending.then(compile).catch((error: unknown) => {
        console.error('Review rebuild failed. Correct the error before reloading.', error)
      })
    }, 250)
  }
  for (const dir of ['src', 'public']) watch(dir, { recursive: true }, schedule)
  watch('wxt.config.ts', schedule)
  console.log('Watching source files. Press Ctrl+C to stop.')
}
