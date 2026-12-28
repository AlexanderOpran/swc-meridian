import { bindNpcs } from '../../adapters/npcs'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/npcs.css?inline'
import NpcsScreen from './NpcsScreen.vue'

export const npcs: ScreenDefinition = {
  name: 'npcs',
  css,
  view: NpcsScreen,
  bind: bindNpcs,
}
