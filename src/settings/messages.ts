import { browser } from 'wxt/browser'
import { fixtureBuild } from '../build-mode'
import { fixtureOrigin } from '../fixture-origin'
import { inactive, readPreferences, type Layout, type Preferences } from './model'

export const signalKey = 'session:interfaceChanged'

const commands = [
  'meridian:preferences',
  'meridian:log',
  'meridian:layout-places',
  'meridian:layout-list',
] as const

/** A command has a name and nothing else, so no page data can travel with it. */
export type Request = { type: (typeof commands)[number] }

export function isRequest(input: unknown): input is Request {
  return (
    typeof input === 'object' &&
    input !== null &&
    Object.keys(input).length === 1 &&
    'type' in input &&
    commands.some((name) => name === input.type)
  )
}

export function acceptsOrigin(url: string | undefined): boolean {
  if (!url) return false
  try {
    const { origin, protocol, username, password } = new URL(url)
    if (username || password) return false
    return fixtureBuild
      ? protocol === 'http:' && origin === fixtureOrigin
      : protocol === 'https:' && origin === 'https://www.swcombine.com'
  } catch {
    return false
  }
}

function send(message: Request): Promise<unknown> {
  return browser.runtime.sendMessage(message)
}

export async function getView(): Promise<Preferences> {
  const response = await send({ type: 'meridian:preferences' })
  return response === null ? { ...inactive } : readPreferences(response)
}

export async function openLog(): Promise<void> {
  const opened = await send({ type: 'meridian:log' })
  if (opened !== true) throw new Error('The log could not be opened.')
}

export async function keepLayout(layout: Layout): Promise<void> {
  await send({ type: `meridian:layout-${layout}` })
}
