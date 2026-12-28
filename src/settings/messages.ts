import { browser } from 'wxt/browser'
import { storage } from 'wxt/utils/storage'
import { fixtureBuild } from '../build-mode'
import { fixtureOrigin } from '../fixture-origin'
import { inactive, readPreferences, type Choice, type Preferences } from './model'

/**
 * The background worker keeps a copy of the settings in session storage. A page can read it before
 * its first paint, while the worker itself may have to start first. The game can't read it.
 */
export const viewKey = 'session:view'

const commands = [
  'meridian:preferences',
  'meridian:log',
  'meridian:layout-places',
  'meridian:layout-list',
  'meridian:figure-man',
  'meridian:figure-woman',
] as const

/** A request has a name and nothing else, so no page data can be sent with it. */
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
  const kept = await storage.getItem<Preferences>(viewKey).catch(() => null)
  if (kept) return readPreferences(kept)
  // Right after the browser has started there is no copy yet.
  const response = await send({ type: 'meridian:preferences' })
  return response === null ? { ...inactive } : readPreferences(response)
}

export async function openLog(): Promise<void> {
  const opened = await send({ type: 'meridian:log' })
  if (opened !== true) throw new Error('The notes could not be opened.')
}

export async function keepChoice(choice: Choice): Promise<void> {
  await send({ type: `meridian:${choice}` })
}
