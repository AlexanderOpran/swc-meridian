import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { liveEnvironment } from './live.ts'
import { flags, regions, screens, surveyScreen, type Survey } from './survey-browser.ts'

function record(value: unknown, size: number): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === size
  )
}

function validSurvey(value: unknown): value is Survey {
  return (
    record(value, flags.length + regions.length) &&
    flags.every((key) => typeof value[key] === 'boolean') &&
    regions.every((key) => {
      const region = value[key]
      return (
        record(region, 2) &&
        typeof region.overflow === 'boolean' &&
        typeof region.width === 'number' &&
        Number.isInteger(region.width) &&
        region.width >= 0 &&
        region.width <= 16384
      )
    })
  )
}

// The CLI can include page metadata or errors even in raw mode. Never print its output.
export function parseSurvey(raw: string): Survey | null {
  try {
    const data: unknown = JSON.parse(raw)
    return validSurvey(data) ? data : null
  } catch {
    return null
  }
}

function inspect(screen: (typeof screens)[number]): Survey | null {
  const root = resolve(import.meta.dirname, '..')
  const stamp = join(root, '.output', 'chrome-mv3-dev', 'revision.txt')
  const revision = readFileSync(stamp, 'utf8').trim()
  if (!Number.isFinite(Date.parse(revision)) || new Date(revision).toISOString() !== revision)
    return null
  const cli = join(root, 'node_modules', '@playwright', 'cli', 'playwright-cli.js')
  const code = `() => (${surveyScreen.toString()})('${screen}', '${revision}')`
  const result = spawnSync(process.execPath, [cli, '-s=swc', '--raw', 'eval', code], {
    cwd: root,
    env: liveEnvironment(process.env, join(root, '.private', 'live', 'automatic')),
    stdio: ['ignore', 'pipe', 'ignore'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
    maxBuffer: 4096,
  })
  if (result.status !== 0 || result.error || readFileSync(stamp, 'utf8').trim() !== revision)
    return null
  return parseSurvey(result.stdout)
}

export function runSurvey(args: string[]): number {
  const screen = screens.find((entry) => entry === args[0])
  if (args.length !== 1 || !screen) {
    console.error(`Usage: npm run live:map -- <${screens.join('|')}>`)
    return 2
  }
  try {
    const survey = inspect(screen)
    if (survey) {
      console.log(JSON.stringify(survey, null, 2))
      return 0
    }
  } catch {
    // Neither filesystem diagnostics nor CLI failures belong in review output.
  }
  console.error('Survey stopped. Check the approved tab, intended screen and current review build.')
  return 1
}

if (import.meta.main) process.exitCode = runSurvey(process.argv.slice(2))
