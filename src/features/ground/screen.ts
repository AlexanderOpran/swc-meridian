import { bindGround } from '../../adapters/ground'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/ground.css?inline'
import GroundScreen from './GroundScreen.vue'

export const ground: ScreenDefinition = {
  name: 'ground',
  css,
  view: GroundScreen,
  bind: bindGround,
}
