import { createApp } from 'vue'
import { createLogRepository } from '../../features/log/repository'
import { preferences } from '../../settings/store'
import LogPage from '../../features/log/LogPage.vue'
import '../../styles/page.css'

createApp(LogPage, {
  repository: createLogRepository(),
  store: preferences,
  onClose: () => window.close(),
}).mount('#app')
