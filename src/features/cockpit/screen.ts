import { bindCockpit } from '../../adapters/cockpit'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/cockpit.css?inline'
import CockpitScreen from './CockpitScreen.vue'

export const cockpit: ScreenDefinition = {
  name: 'cockpit',
  css,
  view: CockpitScreen,
  bind: bindCockpit,
}
