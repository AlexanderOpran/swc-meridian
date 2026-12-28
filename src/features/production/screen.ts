import { bindProduction } from '../../adapters/production'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/production.css?inline'
import ProductionScreen from './ProductionScreen.vue'

export const production: ScreenDefinition = {
  name: 'production',
  css,
  view: ProductionScreen,
  bind: bindProduction,
}
