import { bindShips } from '../../adapters/ships'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/ship-ledger.css?inline'
import ShipsScreen from './ShipsScreen.vue'

export const ships: ScreenDefinition = {
  name: 'ships',
  css,
  view: ShipsScreen,
  bind: bindShips,
}
