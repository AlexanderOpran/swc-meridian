import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: 'list',
  use: { baseURL, viewport: { width: 1366, height: 768 } },
  webServer: {
    command: 'npm run preview',
    url: `${baseURL}/native.html`,
    reuseExistingServer: !process.env.CI,
  },
})
