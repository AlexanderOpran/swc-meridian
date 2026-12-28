import { bindEquipment } from '../../adapters/equipment'
import type { ScreenDefinition } from '../../integration/screens'
import css from '../../styles/equipment.css?inline'
import EquipmentScreen from './EquipmentScreen.vue'

export const equipment: ScreenDefinition = {
  name: 'equipment',
  css,
  view: EquipmentScreen,
  bind: bindEquipment,
}
