import { defineConfig } from 'wxt'
import { brand } from './src/brand'
import { deny } from './scripts/vite-privacy'

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-vue'],
  manifestVersion: 3,
  manifest: {
    name: brand.name,
    description: brand.description,
    permissions: ['storage'],
  },
  webExt: { disabled: true },
  dev: { reloadCommand: false },
  imports: false,
  vite: ({ command, mode }) => ({
    server: { fs: { deny } },
    define: {
      __MERIDIAN_BUILD__: JSON.stringify(
        mode === 'review' || mode === 'review-fixture'
          ? (process.env.MERIDIAN_REVIEW_ID ?? '')
          : command === 'serve'
            ? new Date().toISOString()
            : '',
      ),
    },
    build: { target: 'chrome120' },
  }),
  hooks: {
    'build:manifestGenerated'(wxt, manifest) {
      const { mode } = wxt.config
      const content = manifest.content_scripts?.[0]
      if (!content) return
      // Only the test builds run on this computer's own address.
      if (mode === 'fixture' || mode === 'review-fixture') content.matches = ['http://127.0.0.1/*']
      if (mode !== 'review' && mode !== 'review-fixture') return
      if (!content.matches?.length) throw new Error('Review requires an explicit host match.')
      // Chromium caches the scripts of the manifest until the extension is reloaded. A fixed loader
      // imports the current build instead. Only the content script is exposed to the page.
      content.js = ['review-loader.js']
      manifest.web_accessible_resources = [
        { resources: ['content-scripts/content.js'], matches: content.matches },
      ]
    },
  },
})
