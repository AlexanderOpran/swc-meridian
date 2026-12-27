import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { liveArgs, liveEnvironment } from '../../scripts/live'

describe('signed-in review commands', () => {
  it('uses only the extension bridge and keeps user tabs open on detach', () => {
    expect(liveArgs(['attach'])).toEqual([
      'attach',
      '--extension=chrome',
      '--session=swc',
      '--config=scripts/live.config.json',
    ])
    expect(liveArgs(['detach'])).toEqual(['-s=swc', 'detach'])
  })

  it('preserves a nondefault Edge profile name as a single argument', () => {
    expect(liveArgs(['attach', '--extension=msedge', '--profile-dir-name', 'Profile 2'])).toEqual([
      'attach',
      '--extension=msedge',
      '--session=swc',
      '--config=scripts/live.config.json',
      '--profile-dir-name=Profile 2',
    ])
  })

  it('uses the installed Chromium and separate review directory with the approval bridge', () => {
    expect(liveArgs(['attach', '--extension=chromium'])).toEqual([
      'attach',
      '--extension=chromium',
      '--session=swc',
      '--config=scripts/live.config.json',
    ])
    const source = {
      LOCALAPPDATA: 'local',
      PLAYWRIGHT_MCP_EXECUTABLE_PATH: 'ignored browser',
      PLAYWRIGHT_MCP_USER_DATA_DIR: 'ignored profile',
      PLAYWRIGHT_MCP_EXTENSION_TOKEN: 'unused',
    }
    const env = liveEnvironment(source, 'private', 'bundled chromium')
    expect(env.PLAYWRIGHT_MCP_EXECUTABLE_PATH).toBe('bundled chromium')
    expect(env.PLAYWRIGHT_MCP_USER_DATA_DIR).toBe(join('local', 'Meridian', 'Chromium Review'))
    expect(env.PLAYWRIGHT_MCP_EXTENSION_TOKEN).toBeUndefined()
    expect(liveEnvironment(source, 'private').PLAYWRIGHT_MCP_USER_DATA_DIR).toBeUndefined()
  })

  it.each([
    ['attach', '--extension=firefox'],
    ['attach', '--cdp=remote-debugging://chrome'],
    ['attach', '--config=other.json'],
    ['attach', '--session=other'],
    ['attach', '--profile-dir-name=../Default'],
    ['attach', '--profile-dir-name=C:\\Profile'],
    ['attach', '--profile-dir-name='],
    ['attach', 'unexpected'],
    ['detach', '--close-tabs'],
  ])('rejects %s %s before invoking the CLI', (action, option) => {
    expect(() => liveArgs([action, option])).toThrow()
  })

  it('isolates the review process from inherited access and output settings', () => {
    const source = {
      PATH: 'local',
      PLAYWRIGHT_MCP_EXTENSION_TOKEN: 'unused',
      playwright_mcp_close_tabs_on_disconnect: '1',
      PLAYWRIGHT_MCP_CDP_ENDPOINT: 'unused',
      PLAYWRIGHT_MCP_OUTPUT_DIR: 'public',
      PWTEST_CLI_GLOBAL_CONFIG: 'elsewhere',
      DEBUG: '*',
    }
    expect(liveEnvironment(source, 'private')).toEqual({
      PATH: 'local',
      NO_UPDATE_NOTIFIER: '1',
      PWTEST_CLI_GLOBAL_CONFIG: 'private',
    })
    expect(source.PLAYWRIGHT_MCP_OUTPUT_DIR).toBe('public')
  })
})
