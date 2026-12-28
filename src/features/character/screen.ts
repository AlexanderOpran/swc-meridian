import { bindCharacter } from '../../adapters/character'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/character.css?inline'
import CharacterScreen from './CharacterScreen.vue'

export const character: ScreenDefinition = {
  name: 'character',
  css,
  view: CharacterScreen,
  bind: bindCharacter,
}
