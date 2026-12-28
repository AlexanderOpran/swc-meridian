import type { ScreenDefinition } from '../../integration/screens'
import { character } from '../character/screen'
import { cockpit } from '../cockpit/screen'
import { equipment } from '../equipment/screen'
import { ground } from '../ground/screen'
import { location } from '../location/screen'
import { market } from '../market/screen'
import { messages } from '../messages/screen'
import { npcs } from '../npcs/screen'
import { party } from '../party/screen'
import { production } from '../production/screen'
import { ships } from '../ships/screen'
import { weapons } from '../weapons/screen'

/** The screens of the release. Each adapter was written against the real page. */
export const screens: readonly ScreenDefinition[] = [
  equipment,
  location,
  ground,
  ships,
  cockpit,
  character,
  party,
  npcs,
  messages,
  market,
  weapons,
]

/** Development builds only: the real page was never seen, so the adapter is a guess. */
export const studies: readonly ScreenDefinition[] = [production]
