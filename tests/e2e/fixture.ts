import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test as base, type Locator, type Page } from '@playwright/test'

// Only used inside the isolated extension service worker, on the fixture tab.
declare const chrome: Pick<typeof import('wxt/browser').browser, 'tabs'>

export const compact = { width: 390, height: 844 }
export const viewports = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, compact]
export const fixedDate = '2026-03-19'

interface Extension {
  zoom200(page: Page): Promise<void>
  open(view: 'popup' | 'log'): Promise<Page>
  launchLog(trigger: Locator): Promise<Page>
}

export const test = base.extend<{ extension: Extension; productionBuild: boolean }>({
  productionBuild: [false, { option: true }],
  context: async ({ playwright, baseURL, viewport, productionBuild }, use) => {
    if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
    const build = resolve(productionBuild ? '.output/chrome-mv3' : '.output/chrome-mv3-fixture')
    const manifest: unknown = JSON.parse(await readFile(resolve(build, 'manifest.json'), 'utf8'))
    expect(manifest).toMatchObject({
      manifest_version: 3,
      permissions: ['storage'],
      content_scripts: [
        { matches: [productionBuild ? 'https://www.swcombine.com/*' : 'http://127.0.0.1/*'] },
      ],
      action: { default_popup: 'popup.html' },
    })
    // An empty userDataDir creates a new temporary profile for every test.
    const context = await playwright.chromium.launchPersistentContext('', {
      channel: 'chromium',
      baseURL,
      viewport,
      locale: 'en-US',
      timezoneId: 'UTC',
      reducedMotion: 'reduce',
      args: [
        `--disable-extensions-except=${build}`,
        `--load-extension=${build}`,
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ],
    })
    try {
      const failures: string[] = []
      context.on('weberror', (event) => failures.push(event.error().message))
      context.on('request', (request) => {
        const { protocol, origin } = new URL(request.url())
        if (['http:', 'https:'].includes(protocol) && origin !== baseURL)
          failures.push(`External request to ${origin}`)
      })
      await context.clock.setFixedTime(new Date(`${fixedDate}T12:00:00Z`))
      await use(context)
      expect(failures).toEqual([])
    } finally {
      await context.close()
    }
  },
  page: async ({ context }, use) => {
    await use(context.pages()[0] ?? (await context.newPage()))
  },
  extension: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
    const origin = new URL(worker.url())
    expect(origin.protocol).toBe('chrome-extension:')
    const url = (view: string) => new URL(`/${view}.html`, origin).href
    await use({
      async zoom200(page) {
        await page.bringToFront()
        const width = await page.evaluate(() => innerWidth)
        await worker.evaluate(() => chrome.tabs.setZoom(2))
        await expect
          .poll(() => page.evaluate(() => [innerWidth, devicePixelRatio]))
          .toEqual([Math.round(width / 2), 2])
      },
      async open(view) {
        const page = await context.newPage()
        await page.goto(url(view))
        return page
      },
      async launchLog(trigger) {
        const [log] = await Promise.all([context.waitForEvent('page'), trigger.press('Space')])
        await expect(log).toHaveURL(url('log'))
        return log
      },
    })
  },
})

export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

export function select(page: Page, name: string) {
  return page.getByRole('checkbox', { name: `Select ${name}`, exact: true })
}

export async function expectAlignedColumns(rows: Locator) {
  const edges = await rows.evaluateAll((elements) =>
    elements.map((row) => [...row.children].map((cell) => cell.getBoundingClientRect().right)),
  )
  expect(edges.length).toBeGreaterThan(1)
  for (const row of edges) expect(row).toEqual(edges[0])
}

export async function closeLog(log: Page, action: 'Close log' | 'Discard changes' = 'Close log') {
  const control = button(log, action)
  await control.focus()
  await expect(control).toBeFocused()
  await log.keyboard.down('Space')
  // The tab can close before Chromium acknowledges key-up. Require the actual
  // close event in either order and fail if the whole browser context went away.
  await Promise.all([
    log.waitForEvent('close'),
    log.keyboard.up('Space').catch((error: unknown) => {
      if (
        !(error instanceof Error) ||
        !error.message.includes('Target page, context or browser has been closed')
      )
        throw error
    }),
  ])
  expect(log.context().isClosed()).toBe(false)
}

export async function inventory(page: Page) {
  await page.goto('/native.html')
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(24)
  await expect(page.locator('tbody [data-art-ready="true"]')).toHaveCount(24)
}

export async function audit(page: Page, ...surfaces: string[]) {
  // Axe's default rules omit the WCAG 2.2 minimum target size check.
  const { passes, violations } = await new AxeBuilder({ page })
    .options({ rules: { 'target-size': { enabled: true } } })
    .analyze()
  // Verify that axe actually traversed each shadow root or extension page.
  const targets = passes.flatMap((rule) => rule.nodes.flatMap((node) => node.target.flat()))
  for (const selector of surfaces) expect(targets).toContain(selector)
  expect(
    violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })),
    ),
  ).toEqual([])
}

export async function capture(page: Page, name: string) {
  await page.mouse.move(0, 0)
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].some(
      (font) => font.family.includes('Meridian Inter') && font.status === 'loaded',
    )
  })
  expect(loaded).toBe(true)
  const clipped = await page
    .locator('html, body, nav, main, fieldset, form, aside, tr, td, strong, h1, h2, button')
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
        .map((node) => node.outerHTML.slice(0, 120)),
    )
  expect(clipped).toEqual([])
  // Generated review images stay under test-results. Never update tracked baselines.
  await page.screenshot({
    path: test.info().outputPath(`${name}.png`),
    animations: 'disabled',
    caret: 'hide',
  })
}
