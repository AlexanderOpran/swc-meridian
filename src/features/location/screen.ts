import { bindLocation } from '../../adapters/location'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/location.css?inline'
import LocationScreen from './LocationScreen.vue'

export const location: ScreenDefinition = {
  name: 'location',
  css,
  view: LocationScreen,
  bind: bindLocation,
}
