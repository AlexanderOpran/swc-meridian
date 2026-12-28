import { createApp } from 'vue'
import SettingsPanel from '../src/features/settings/SettingsPanel.vue'
import { demoSettings } from './demos'
import { previewLink, previewTheme } from './theme'
import '../src/styles/page.css'

// The toolbar popup as a page. Changes last until the page reloads.
createApp(SettingsPanel, {
  store: demoSettings(previewTheme),
  openLog: () => {
    location.href = previewLink('./log.html')
    return Promise.resolve()
  },
}).mount('#app')
