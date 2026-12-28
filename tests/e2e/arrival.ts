import { chromium, expect, type Page } from '@playwright/test'

/**
 * The practice pages build themselves with scripts. Tests of the first frames need pages that
 * arrive as finished HTML, like the game's own, so this saves what the scripts have built.
 */
export async function finishedPages(baseURL: string | undefined, views: readonly string[]) {
  const browser = await chromium.launch({ channel: 'chromium' })
  const pages = await Promise.all(
    views.map(async (view) => {
      const page = await browser.newPage()
      await page.goto(`${baseURL}/native-screens.html?view=${view}`)
      await expect(page.locator('.swc-content-left')).toBeVisible()
      const html = await page.evaluate(() => {
        for (const script of document.querySelectorAll('script')) script.remove()
        return '<!doctype html>' + document.documentElement.outerHTML
      })
      return [view, html] as const
    }),
  )
  await browser.close()
  return new Map(pages)
}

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

/** Answers with the saved pages, and with a plain one for every other view. */
export async function serve(page: Page, pages: ReadonlyMap<string, string>) {
  await page.route('**/native-screens.html*', async (route) => {
    const { searchParams } = new URL(route.request().url())
    // The menus name an inventory in another way than a screen.
    const view = searchParams.get('view') ?? searchParams.get('entityType') ?? ''
    const body =
      pages.get(view)?.replace('<head>', '<head>' + watch) ??
      `<!doctype html><title>Other</title>${watch}<h1>Another page</h1><input autofocus>`
    await route.fulfill({ contentType: 'text/html', body })
  })
}

/** The number of frames that showed the game's own page. */
export const exposed = (page: Page) =>
  page.evaluate(() => (window as unknown as { exposed: number }).exposed)
