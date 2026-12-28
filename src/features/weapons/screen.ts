import { bindWeapons } from '../../adapters/weapons'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/weapons.css?inline'
import WeaponsScreen from './WeaponsScreen.vue'

/** Weapons Targeting and Weapons Overview. */
export const weapons: ScreenDefinition = {
  name: 'weapons',
  css,
  view: WeaponsScreen,
  bind: bindWeapons,
}
