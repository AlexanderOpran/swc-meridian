import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import pkg from '../package.json' with { type: 'json' }

// Collects what a release on GitHub shows: the ZIP that `pnpm run zip` has inspected, and the notes.
const folder = resolve('.output/release')

/** The part of the changelog below the heading of one version. */
function changesOf(version: string): string {
  const [, ...parts] = readFileSync('CHANGELOG.md', 'utf8').split(/^## /mu)
  const part = parts.find((text) => text.split(/\s/u, 1)[0] === version)
  assert(part, `CHANGELOG.md has no part for ${version}`)
  const changes = part.slice(part.indexOf('\n')).trim()
  assert(changes, `CHANGELOG.md says nothing about ${version}`)
  return changes
}

const install = `## Install or update

1. Download **meridian.zip** below and unzip it into a folder that can stay where it is.
2. Open \`chrome://extensions\`, \`edge://extensions\` or \`brave://extensions\` and switch on **Developer mode**.
3. Choose **Load unpacked** and pick that folder.

**To update**, put the new files into the same folder and press the reload button on Meridian's card. Your notes belong to that folder, so a different one starts empty.`

const [tag] = process.argv.slice(2)
assert.equal(tag, `v${pkg.version}`, 'The tag has to match the version in package.json')

mkdirSync(folder, { recursive: true })
// The name never changes, so one link always leads to the newest version, and unzipping an update
// suggests the same folder again.
copyFileSync(
  resolve('.output', `${pkg.name}-${pkg.version}-chrome.zip`),
  join(folder, 'meridian.zip'),
)
writeFileSync(join(folder, 'notes.md'), `${changesOf(pkg.version)}\n\n${install}\n`)
process.stdout.write(`Ready to publish ${tag} from ${folder}\n`)
