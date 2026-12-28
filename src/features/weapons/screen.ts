import { bindWeapons } from '../../adapters/weapons'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/weapons.css?inline'
import WeaponsScreen from './WeaponsScreen.vue'

/** Two pages of one family: whom to shoot at, and what with. */
export const weapons: ScreenDefinition = {
  name: 'weapons',
  css,
  view: WeaponsScreen,
  bind: bindWeapons,
}
