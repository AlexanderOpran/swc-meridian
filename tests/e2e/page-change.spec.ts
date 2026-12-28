import { chromium, expect, type Page } from '@playwright/test'
import { test } from './fixture'

// Used only in the extension's service worker.
declare const chrome: Pick<typeof import('wxt/browser').browser, 'runtime' | 'storage'>

// The practice pages build themselves with scripts. These tests need pages that arrive as finished
// HTML, like the game's own, so they save what the scripts have built and serve that.
const saved = new Map<string, string>()

test.beforeAll(async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chromium' })
  await Promise.all(
    ['Party', 'Messages'].map(async (view) => {
      const page = await browser.newPage()
      await page.goto(`${baseURL}/native-screens.html?view=${view}`)
      await expect(page.locator('.swc-content-left')).toBeVisible()
      saved.set(
        view,
        await page.evaluate(() => {
          for (const script of document.querySelectorAll('script')) script.remove()
          return '<!doctype html>' + document.documentElement.outerHTML
        }),
      )
    }),
  )
  await browser.close()
})

/** Notes for every painted frame whether the player could see the game's own page in it. */
const watch = `<script>
  window.exposed = 0
  const look = () => {
    const hidden = !document.body || getComputedStyle(document.body).opacity === '0'
    if (!hidden && !document.querySelector('meridian-bridge')) window.exposed++
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
</script>`

async function serve(page: Page) {
  await page.route('**/native-screens.html*', async (route) => {
    const view = new URL(route.request().url()).searchParams.get('view') ?? ''
    const body =
      saved.get(view)?.replace('<head>', '<head>' + watch) ??
      `<!doctype html><title>Other</title>${watch}<h1>Another page</h1><input autofocus>`
    await route.fulfill({ contentType: 'text/html', body })
  })
}
const open = (page: Page, view: string) => page.goto('/native-screens.html?view=' + view)
const station = (page: Page, name: string) =>
  page.locator('meridian-stations').getByRole('link', { name })
const exposed = (page: Page) =>
  page.evaluate(() => (window as unknown as { exposed: number }).exposed)

test('the page of the game is never seen before the screen of Meridian', async ({ page }) => {
  await serve(page)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  expect(await exposed(page)).toBe(0)
})

test('a page without a screen appears as it is and keeps its focus', async ({ page }) => {
  await serve(page)
  await open(page, 'Other')
  await expect(page.getByRole('heading', { name: 'Another page' })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
  await expect(page.locator('input')).toBeFocused()
})

async function switchOff(popup: Page) {
  const power = popup.getByRole('switch').first()
  await power.click()
  await expect(power).not.toBeChecked()
  await popup.close()
}

test('nothing is covered while Meridian is off', async ({ page, extension }) => {
  await switchOff(await extension.open('popup'))
  await serve(page)
  await open(page, 'Party')
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
  await expect(page.locator('meridian-bridge')).toHaveCount(0)
})

test('the first page after a start of the browser is not left covered', async ({
  context,
  page,
  extension,
}) => {
  await switchOff(await extension.open('popup'))
  await serve(page)
  // The copy of the settings is missing then. The page asks for them, and the copy is written
  // before the answer arrives. Here every switch in it is off.
  await context.serviceWorkers()[0]?.evaluate(async () => {
    const { view } = await chrome.storage.session.get('view')
    await chrome.storage.session.remove('view')
    chrome.runtime.onMessage.addListener(() => {
      const off = Object.assign({}, view, { redesign: false, tools: false })
      chrome.storage.session.set({ view: off }).catch(console.error)
    })
  })
  await open(page, 'Party')
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
})

test('a press answers at once, and the wait ends when the player stops it', async ({ page }) => {
  await serve(page)
  await open(page, 'Party')
  const next = station(page, 'Character')
  await expect(next).toBeVisible()
  // Playwright waits for a navigation before it looks at the page, so the page takes the notes.
  const link = await next.elementHandle()
  await page.evaluate((target) => {
    const root = document.documentElement
    const notes: string[] = []
    Object.assign(window, { notes })
    const note = () => {
      const going = target?.hasAttribute('data-meridian-going')
      notes.push(
        `${going ? 'pressed' : 'free'}, ${'meridianLeaving' in root.dataset ? 'waiting' : 'still'}`,
      )
    }
    new MutationObserver(note).observe(root, { attributes: true })
    target?.addEventListener('click', () => setTimeout(() => window.stop(), 300))
  }, link)
  await page.route('**/native-screens.html*', () => {
    // The server never answers.
  })
  await next.click({ noWaitAfter: true })
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { notes: string[] }).notes))
    .toEqual(['pressed, waiting', 'free, still'])
  await expect(page.locator('meridian-screen')).toBeVisible()
})

test('going back shows the finished page at the same place', async ({ page }) => {
  await serve(page)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }))
  const top = await page.evaluate(() => window.scrollY)
  await open(page, 'Messages')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await page.goBack()
  await expect(page.locator('meridian-screen')).toBeVisible()
  expect(await exposed(page)).toBe(0)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top)
})
