import { readFile, writeFile } from 'node:fs/promises'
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
  /** Choose a theme in the settings and come back once it has been stored. */
  theme(name: string, page: Page): Promise<Page>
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
      async theme(name, page) {
        const settings = await this.open('popup')
        await settings.getByRole('radio', { name }).check()
        // The page repaints only after the choice is stored. Closing it earlier could lose it.
        await expect(settings.locator('html')).toHaveAttribute(
          'data-meridian-theme',
          name.toLowerCase(),
        )
        await page.bringToFront()
        return settings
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

/** The count of checked gear in the dock, in its own words. */
export function tally(page: Page, words: string) {
  return page.getByRole('region', { name: 'Checked gear' }).getByText(words, { exact: true })
}

/** One item as the game lists it. */
export function row(page: Page, name: string) {
  return page.locator(`tr.inventory_entity_row[data-name="${name}"]`)
}

/** The game's own picture of an item, which is a link. */
export function picture(page: Page, name: string) {
  return row(page, name).locator('.inventory_image').getByRole('link')
}

/** The game's action for everything that is checked: write one line on each of them. */
export async function infotext(page: Page) {
  await page.locator('#eActionType').selectOption({ label: 'Set Infotext' })
  return page.getByRole('textbox', { name: 'Infotext', exact: true })
}

/** The game's answer to an action. */
export function receipt(page: Page) {
  return page.getByRole('status', { name: 'Inventory feedback' })
}

/** Lay the game's own lines over a card and open the editor of its name. */
export async function rename(page: Page, name: string) {
  await button(page, `Edit ${name}`).click()
  await row(page, name).getByRole('button', { name, exact: true }).click()
  return page.getByRole('textbox', { name: 'Item name', exact: true })
}

/** Open the game's own filter panel. A small window keeps its key behind another one. */
export async function openFilter(page: Page) {
  const tools = button(page, 'Filter, sort and select')
  if ((await tools.isVisible()) && (await tools.getAttribute('aria-expanded')) === 'false')
    await tools.click()
  await page.locator('meridian-tools').getByRole('button', { name: 'Filter', exact: true }).click()
  const panel = page.locator('#divFilter')
  await expect(panel).toBeVisible()
  return panel
}

/** Choose what the filter should leave on the page. Nothing changes before its own button. */
export async function chooseStatus(
  panel: Locator,
  status: 'All items' | 'Ready' | 'Needs attention',
) {
  const choice = panel.getByRole('combobox', { name: 'Status' })
  if (!(await choice.isVisible())) await panel.getByText('Add Filter', { exact: true }).click()
  await choice.selectOption({ label: status })
}

export async function filterBy(page: Page, status: 'All items' | 'Ready' | 'Needs attention') {
  const panel = await openFilter(page)
  await chooseStatus(panel, status)
  await panel.getByRole('button', { name: 'Filter', exact: true }).click()
  await expect(panel).toBeHidden()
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

/** A sticky dock covers the controls that lie under it right now. Judge those in the open. */
async function tooSmall(page: Page, targets: string[][]): Promise<string[]> {
  const [path, ...others] = targets
  if (!path) return []
  const place = path
    .slice(1)
    .reduce((host, part) => host.locator(part), page.locator(path[0] ?? ''))
  await place.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const { violations } = await new AxeBuilder({ page }).withRules(['target-size']).analyze()
  const failing = violations.flatMap(({ nodes }) =>
    nodes.map(({ target }) => target.flat().join(' ')),
  )
  const name = path.join(' ')
  return [...(failing.includes(name) ? [name] : []), ...(await tooSmall(page, others))]
}

export async function audit(page: Page, ...surfaces: string[]) {
  // Axe's default rules omit the WCAG 2.2 minimum target size check.
  const { passes, violations } = await new AxeBuilder({ page })
    .options({ rules: { 'target-size': { enabled: true } } })
    .analyze()
  // Verify that axe actually traversed each shadow root or extension page.
  const targets = passes.flatMap((rule) => rule.nodes.flatMap((node) => node.target.flat()))
  for (const selector of surfaces) expect(targets).toContain(selector)
  const small = violations.find(({ id }) => id === 'target-size')?.nodes ?? []
  if (small.length) {
    const top = await page.evaluate(() => window.scrollY)
    expect(
      await tooSmall(
        page,
        small.map(({ target }) => target.flat()),
      ),
    ).toEqual([])
    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'instant' })
    }, top)
  }
  expect(
    violations
      .filter(({ id }) => id !== 'target-size')
      .flatMap(({ id, nodes }) =>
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
        // Words that only a screen reader gets are one pixel wide on purpose.
        .filter((node) => node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1)
        .map((node) => node.outerHTML.slice(0, 120)),
    )
  expect(clipped).toEqual([])
  // Generated review images stay under test-results. Never update tracked baselines.
  const path = test.info().outputPath(`${name}.png`)
  // With browser zoom, page.screenshot() cuts a scrolled page at the wrong place and can come out
  // empty. The browser's own picture of the window is right.
  if (await page.evaluate(() => devicePixelRatio > 1 && scrollY > 0)) {
    const session = await page.context().newCDPSession(page)
    const { data } = await session.send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path, Buffer.from(data, 'base64'))
    await session.detach()
    return
  }
  await page.screenshot({ path, animations: 'disabled', caret: 'hide' })
}
