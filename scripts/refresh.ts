import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { liveEnvironment } from './live.ts'
import { requestReview } from './review-browser.ts'

const results = {
  updated: 'Meridian updated in place. The game document stayed open.',
  current: 'The current Meridian build is already active.',
  verified:
    'My Owned Items is running the current build. Visible rows fit and native actions follow the list.',
  equipment:
    'The current build marks Equipment in the shared navigation and leaves the activity native.',
  stale: 'The tab uses an earlier build. Use pnpm run live:refresh when ready.',
  inactive: 'The build is present but the redesigned screen is inactive or incomplete.',
  overlap: 'Check the document width and the position of any original action panel.',
  clipped: 'A visible control or inventory cell may be clipped.',
  alignment: 'A visible cell is out of line with its heading.',
  'wrong-screen': 'Stopped. Share only the intended My Owned Items or Equipment tab.',
  'no-loader': 'The review loader is not active. See docs/live-review.md for first setup.',
  busy: 'Finish the open interaction before applying this build.',
  different: 'The build changed during review. Repeat after compilation finishes.',
  failed: 'The update did not finish. Verify the review build and attachment.',
}

export function refreshReview(revision: string, inspectOnly = false): boolean {
  if (!Number.isFinite(Date.parse(revision)) || new Date(revision).toISOString() !== revision) {
    throw new Error('Invalid review build stamp.')
  }
  const root = resolve(import.meta.dirname, '..')
  const cli = join(root, 'node_modules', '@playwright', 'cli', 'playwright-cli.js')
  const code = `() => (${requestReview.toString()})('${revision}', 'https://www.swcombine.com', ${inspectOnly})`
  const result = spawnSync(process.execPath, [cli, '-s=swc', '--raw', 'eval', code], {
    cwd: root,
    encoding: 'utf8',
    env: liveEnvironment(process.env, join(root, '.private', 'live', 'automatic')),
    windowsHide: true,
    timeout: 15000,
    maxBuffer: 4096,
  })
  // Compare the output with known results. Never print CLI errors or page text.
  if (result.status === 0) {
    for (const [status, message] of Object.entries(results)) {
      if (![status, JSON.stringify(status)].includes(result.stdout.trim())) continue
      console.log(message)
      return inspectOnly
        ? status === 'verified' || status === 'equipment'
        : status === 'updated' || status === 'current'
    }
  }
  console.error('Could not verify the build. Check that the selected tab is attached as swc.')
  return false
}

if (import.meta.main) {
  const revision = readFileSync('.output/chrome-mv3-dev/revision.txt', 'utf8').trim()
  if (!refreshReview(revision, process.argv.includes('--inspect'))) process.exitCode = 1
}
