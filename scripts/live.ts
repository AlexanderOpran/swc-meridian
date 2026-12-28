import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, realpathSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const usage = `pnpm run live:attach [--extension=chrome|chromium|msedge] [--profile-dir-name="Profile 2"]
pnpm run live:detach`

export function liveArgs([action, ...args]: string[]): string[] {
  if (action === 'detach' && !args.length) return ['-s=swc', 'detach']
  if (action !== 'attach') throw new Error(usage)

  const { values } = parseArgs({
    args,
    options: {
      extension: { type: 'string', default: 'chrome' },
      'profile-dir-name': { type: 'string' },
    },
  })
  const { extension, 'profile-dir-name': profile } = values
  if (extension !== 'chrome' && extension !== 'chromium' && extension !== 'msedge') {
    throw new Error(usage)
  }
  // Only a directory name is accepted, never a path.
  if (profile !== undefined && !/^[\p{L}\d][\p{L}\d ._-]{0,127}$/u.test(profile)) {
    throw new Error(usage)
  }
  return [
    'attach',
    `--extension=${extension}`,
    '--session=swc',
    '--config=scripts/live.config.json',
    ...(profile ? [`--profile-dir-name=${profile}`] : []),
  ]
}

export function liveEnvironment(
  source: NodeJS.ProcessEnv,
  privateDir: string,
  chromiumPath?: string,
): NodeJS.ProcessEnv {
  // Drop inherited Playwright and debug settings, such as tokens, endpoints and recordings.
  const env = Object.fromEntries(
    Object.entries(source).filter(([key]) => !/^(?:PLAYWRIGHT_|PWTEST_|PWDEBUG|DEBUG$)/i.test(key)),
  )
  if (chromiumPath) {
    // The review has a browser profile of its own that lasts between reviews.
    const dataDir =
      source.LOCALAPPDATA || source.XDG_DATA_HOME || join(homedir(), '.local', 'share')
    env.PLAYWRIGHT_MCP_EXECUTABLE_PATH = chromiumPath
    env.PLAYWRIGHT_MCP_USER_DATA_DIR = join(dataDir, 'Meridian', 'Chromium Review')
  }
  // Without this the CLI merges the user's global config, even with `--config`.
  return { ...env, NO_UPDATE_NOTIFIER: '1', PWTEST_CLI_GLOBAL_CONFIG: privateDir }
}

async function run(argv: string[]): Promise<number> {
  if (argv.includes('--help')) {
    console.log(usage)
    return 0
  }
  let args: string[]
  try {
    args = liveArgs(argv)
  } catch {
    console.error(usage)
    return 2
  }

  const chromiumPath = args.includes('--extension=chromium')
    ? (await import('@playwright/test')).chromium.executablePath()
    : undefined
  if (chromiumPath && !existsSync(chromiumPath)) {
    console.error('Install the local test browser with pnpm exec playwright install chromium.')
    return 1
  }
  const root = realpathSync(resolve(import.meta.dirname, '..'))
  const output = join(root, '.private', 'live', 'automatic')
  // Playwright ties a named session to the nearest directory that contains `.playwright`.
  mkdirSync(join(root, '.playwright'), { recursive: true })
  mkdirSync(output, { recursive: true, mode: 0o700 })
  if (realpathSync(output) !== output) throw new Error('Use a local private output directory.')

  const attach = args[0] === 'attach'
  if (attach) console.log('Approve only your selected SWC game tab in the Playwright chooser.')
  const cli = join(root, 'node_modules', '@playwright', 'cli', 'playwright-cli.js')
  const invoke = (command: string[]) =>
    spawnSync(process.execPath, [cli, ...command], {
      cwd: root,
      env: liveEnvironment(process.env, output, chromiumPath),
      windowsHide: true,
      // The CLI's output can contain page data and details of the local profile.
      stdio: 'ignore',
    }).status
  const status = invoke(args)
  // The connection can be open even though the snapshot failed, so close it.
  if (attach && status !== 0) invoke(liveArgs(['detach']))

  // Attaching always creates a snapshot of the page. Delete it unread.
  const generated = /^(page|console)-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.(yml|log)$/
  for (const file of readdirSync(output, { withFileTypes: true })) {
    if (!file.isFile()) continue
    const match = generated.exec(file.name)
    if (!match) continue
    const snapshot = match[1] === 'page' && match[2] === 'yml'
    const log = match[1] === 'console' && match[2] === 'log'
    if (snapshot || (log && (!attach || status !== 0))) unlinkSync(join(output, file.name))
  }

  if (status !== 0) {
    console.error(
      attach
        ? 'Could not attach. Check the browser, profile and Playwright Extension, then confirm swc is disconnected before retrying.'
        : 'Could not confirm disconnection. Disconnect swc from Manage clients in the Playwright Extension.',
    )
    return status ?? 1
  }
  console.log(
    attach
      ? 'Session swc connected. Verify the origin and Meridian development marker before inspection.'
      : 'Session swc is disconnected. Your tabs stay open.',
  )
  return 0
}

if (import.meta.main) process.exitCode = await run(process.argv.slice(2))
