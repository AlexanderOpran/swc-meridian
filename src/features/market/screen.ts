import { bindMarket } from '../../adapters/market'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/market.css?inline'
import MarketScreen from './MarketScreen.vue'

export const market: ScreenDefinition = {
  name: 'market',
  css,
  view: MarketScreen,
  bind: bindMarket,
}
