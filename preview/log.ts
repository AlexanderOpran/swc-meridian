import { createApp } from 'vue'
import LogPage from '../src/features/log/LogPage.vue'
import { demoLog, demoSettings } from './demos'
import { previewLink, previewTheme } from './theme'
import '../src/styles/page.css'

createApp(LogPage, {
  repository: demoLog(new URLSearchParams(location.search).has('error')),
  store: demoSettings(previewTheme),
  demo: {
    disclosure: 'Fictional preview · Changes clear on reload',
    receipt: 'Saved for this preview',
  },
  onClose: () => {
    window.close()
    if (!window.closed) location.href = previewLink('./')
  },
}).mount('#app')
