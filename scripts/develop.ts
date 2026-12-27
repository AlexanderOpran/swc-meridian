import { access } from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'wxt'

const server = await createServer({
  outDirTemplate: 'chrome-mv3-sandbox',
  webExt: { disabled: true },
  browser: 'chrome',
  manifestVersion: 3,
})
await server.start()

try {
  const folder = path.resolve('.output/chrome-mv3-sandbox')
  await access(path.join(folder, 'manifest.json'))
  console.log(`Unpacked development extension: ${folder}`)
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: false,
    args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
  })
  browser.once('close', () => {
    server.stop().catch(() => {
      process.exitCode = 1
    })
  })
} catch (error) {
  await server.stop()
  throw error
}
