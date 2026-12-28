import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { liveEnvironment } from './live.ts'
import { outlineScreen, type Outline } from './outline-browser.ts'
import { words } from './outline-words.ts'

const regions = new Map([
  ['--main', '.swc-content-left'],
  ['--menu', '.swc-content-rightmenu'],
  ['--header', '.swc_header'],
])

const reasons = new Map([
  ['wrong-origin', 'Stopped. The shared tab is not on www.swcombine.com.'],
  ['sign-in', 'Stopped. The shared tab shows a sign-in form. Sign in first.'],
])

// The CLI's output can contain page data or errors even in raw mode, so never print it.
export function parseOutline(raw: string): Outline | null {
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    if ('stopped' in data)
      return typeof data.stopped === 'string' && reasons.has(data.stopped)
        ? { stopped: data.stopped }
        : null
    if (!('lines' in data) || !Array.isArray(data.lines)) return null
    const lines = data.lines.filter((line): line is string => typeof line === 'string')
    return lines.length > 0 && lines.length === data.lines.length ? { lines } : null
  } catch {
    return null
  }
}

export function runOutline(args: string[]): number {
  const [name, part = '--main'] = args
  const region = regions.get(part)
  if (args.length > 2 || !region || !name || !/^[a-z][a-z-]{1,30}$/.test(name)) {
    console.error('Usage: pnpm run live:outline <name-for-the-file> [--main|--menu|--header]')
    return 2
  }
  const root = resolve(import.meta.dirname, '..')
  const cli = join(root, 'node_modules', '@playwright', 'cli', 'playwright-cli.js')
  const code = `() => (${outlineScreen.toString()})(${JSON.stringify(words)}, 'https://www.swcombine.com', '${region}')`
  const result = spawnSync(process.execPath, [cli, '-s=swc', '--raw', 'eval', code], {
    cwd: root,
    env: liveEnvironment(process.env, join(root, '.private', 'live', 'automatic')),
    stdio: ['ignore', 'pipe', 'ignore'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 20_000,
    maxBuffer: 4_194_304,
  })
  const outline = result.status === 0 && !result.error ? parseOutline(result.stdout) : null
  if (!outline) {
    console.error('Could not read the shape of the page. Check that the tab is attached as swc.')
    return 1
  }
  if ('stopped' in outline) {
    console.error(reasons.get(outline.stopped))
    return 1
  }
  const folder = join(root, '.private', 'live', 'outlines')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  writeFileSync(join(folder, `${name}.txt`), outline.lines.join('\n') + '\n')
  console.log(`Saved ${outline.lines.length} masked lines to .private/live/outlines/${name}.txt`)
  console.log(outline.lines[0])
  return 0
}

if (import.meta.main) process.exitCode = runOutline(process.argv.slice(2))
