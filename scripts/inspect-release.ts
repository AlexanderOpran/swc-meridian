import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }
import { brand } from '../src/brand.ts'

const directory = resolve('.output/chrome-mv3')
const archive = resolve('.output', `${pkg.name}-${pkg.version}-chrome.zip`)
const content = 'content-scripts/content.js'
const required = [
  'manifest.json',
  'popup.html',
  'log.html',
  'background.js',
  content,
  'Inter-LICENSE.txt',
  'icon/16.png',
  'icon/32.png',
  'icon/48.png',
  'icon/128.png',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function inspectManifest(value: unknown) {
  assert(isRecord(value) && value.manifest_version === 3, 'Expected a Chromium MV3 manifest')
  assert.equal(value.name, brand.name)
  assert.equal(value.version, pkg.version)
  assert.deepEqual(value.permissions, ['storage'])
  for (const key of [
    'host_permissions',
    'optional_permissions',
    'optional_host_permissions',
    'externally_connectable',
    'web_accessible_resources',
    'devtools_page',
  ]) {
    assert(!(key in value), `Unexpected release manifest key: ${key}`)
  }
  assert(isRecord(value.action) && value.action.default_popup === 'popup.html')
  assert(isRecord(value.background) && value.background.service_worker === 'background.js')
  assert(Array.isArray(value.content_scripts) && value.content_scripts.length === 1)
  const script: unknown = value.content_scripts[0]
  assert(isRecord(script))
  assert.deepEqual(script.matches, ['https://www.swcombine.com/*'])
  assert.deepEqual(script.js, [content])
  assert(script.run_at === 'document_start', 'The page has to be covered before its first paint')
  assert(!script.all_frames && !script.match_about_blank && !script.match_origin_as_fallback)
  assert((script.world ?? 'ISOLATED') === 'ISOLATED', 'Use the isolated content-script world')
}

// Inspects only the current version. The ZIP is read in memory, never extracted or executed.
const files = new Set<string>()
for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue
  assert(entry.isFile(), 'Unexpected link in the release tree')
  const name = relative(directory, join(entry.parentPath, entry.name)).replaceAll(sep, '/')
  files.add(name)
}
for (const name of required) assert(files.has(name), `Missing release file: ${name}`)

const pending = new Set(files)
const packed = unzipSync(readFileSync(archive), {
  filter(entry) {
    assert(pending.delete(entry.name), 'Unexpected or duplicate ZIP entry')
    return true
  },
})
assert.equal(pending.size, 0, 'ZIP is missing unpacked files')

/**
 * The checksum of every raster picture in the content script. These are the layers of the figure on
 * the Equipment screen. Look at each picture before changing it: game art must never get in.
 */
const reviewedRasters = '5c9980feb4a95eecd2fe05af8c6ef3ad2064138ff4cde81b7f268bc9e1232fa8'

const generated = /^(?:chunks\/[\w.-]+-[\w-]+\.js|assets\/[\w.-]+-[\w-]+\.(?:css|woff2|svg))$/
const development =
  /127\.0\.0\.1|localhost|\[::1\]|@vite\/client|playwright-cli|\.private\/live|Aster Vale|meridianBuild|meridian:(?:mounted|review|update)|review-loader/i
for (const name of files) {
  assert(required.includes(name) || generated.test(name), `Unreviewed release file: ${name}`)
  assert(!/(?:preview|fixture|gallery|playwright|review|\.test\.|\.spec\.)/i.test(name))
  const bytes = readFileSync(join(directory, name))
  const zipped = packed[name]
  assert(zipped && bytes.length && bytes.equals(zipped), `ZIP contents differ: ${name}`)
  if (!/\.(?:html|css|js|json|svg)$/.test(name)) continue
  const text = bytes.toString('utf8')
  assert(!development.test(text), `Development content in ${name}`)
  if (name === 'manifest.json') inspectManifest(JSON.parse(text))
  if (name === content) {
    assert(!text.includes('captainsLog'), 'Keep private storage out of game tabs')
    assert(
      !/fixture|Back to ships|meridian-(?:ship-scope|filters|inspector)|Northline 4/i.test(text),
      'Keep the unverified ship study and sample data out of play',
    )
    assert(
      !/production-page/.test(text),
      'Keep the screen that never met its real page out of play',
    )
    // The background scenes must be in the package. The item pictures of the preview must not.
    const vectors = Array.from(
      text.matchAll(/data:image\/svg\+xml,([^"]*?%3c\/svg%3e)/gi),
      ([data]) => decodeURIComponent(data),
    )
    for (const id of ['air', 'halo', 'sea']) {
      assert(
        vectors.some((image) => image.includes(`id='${id}'`)),
        'Missing bundled scene: ' + id,
      )
    }
    const rasters = text.match(/data:image\/(?!svg)[^"'`)\s]+/gi) ?? []
    const digest = createHash('sha256').update(rasters.toSorted().join('\n')).digest('hex')
    assert.equal(digest, reviewedRasters, 'Unreviewed raster in content script')
    assert(text.includes('data:font/woff2'), 'Expected the bundled interface typeface')
  }
}
console.log(
  `Verified ${files.size} matching MV3 files, storage only, www.swcombine.com only.\n${archive}`,
)
