import { bindParty } from '../../adapters/party'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/party.css?inline'
import PartyScreen from './PartyScreen.vue'

export const party: ScreenDefinition = {
  name: 'party',
  css,
  view: PartyScreen,
  bind: bindParty,
}
