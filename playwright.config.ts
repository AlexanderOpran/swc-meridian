import { defineConfig } from '@playwright/test'
import { fixtureOrigin as baseURL } from './src/fixture-origin'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: 'list',
  use: { baseURL, viewport: { width: 1366, height: 768 } },
  webServer: {
    command: `pnpm run preview --mode fixture --port ${new URL(baseURL).port}`,
    url: `${baseURL}/native.html`,
    reuseExistingServer: false,
  },
})
