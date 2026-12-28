import { bindMessages } from '../../adapters/messages'
import type { ScreenDefinition } from '../../integration/screens'
import events from '../../styles/events.css?inline'
import mailbox from '../../styles/messages.css?inline'
import MessagesScreen from './MessagesScreen.vue'

export const messages: ScreenDefinition = {
  name: 'messages',
  css: mailbox + events,
  view: MessagesScreen,
  bind: bindMessages,
}
