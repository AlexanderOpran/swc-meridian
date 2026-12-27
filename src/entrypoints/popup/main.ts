import { createApp } from 'vue'
import { browser } from 'wxt/browser'
import { preferences } from '../../settings/store'
import SettingsPanel from '../../features/settings/SettingsPanel.vue'
import '../../styles/page.css'

createApp(SettingsPanel, {
  store: preferences,
  openLog: async () => {
    await browser.tabs.create({ url: browser.runtime.getURL('/log.html') })
    window.close()
  },
}).mount('#app')
