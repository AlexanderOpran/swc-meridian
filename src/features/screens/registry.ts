import type { ScreenDefinition } from '../../integration/screens'
import { character } from '../character/screen'
import { cockpit } from '../cockpit/screen'
import { equipment } from '../equipment/screen'
import { ground } from '../ground/screen'
import { location } from '../location/screen'
import { market } from '../market/screen'
import { messages } from '../messages/screen'
import { party } from '../party/screen'
import { production } from '../production/screen'
import { ships } from '../ships/screen'
import { weapons } from '../weapons/screen'

/**
 * One entry per screen. Each brings its own adapter, view and style sheet, and each adapter was
 * written against the real page.
 */
export const screens: readonly ScreenDefinition[] = [
  equipment,
  location,
  ground,
  ships,
  cockpit,
  character,
  party,
  messages,
  market,
  weapons,
]

/** Nobody has shown these to Meridian yet. They never leave a development build. */
export const studies: readonly ScreenDefinition[] = [production]
