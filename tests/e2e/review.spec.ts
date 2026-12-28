import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium, expect, test } from '@playwright/test'
import { requestReview } from '../../scripts/review-browser'
import { exposed, finishedPages, serve } from './arrival'
import { infotext } from './fixture'

const folder = resolve('.output/chrome-mv3-review-fixture')

function compile() {
  execFileSync(process.execPath, ['scripts/review.ts', '--fixture', '--once'], {
    windowsHide: true,
  })
  return readFileSync(join(folder, 'revision.txt'), 'utf8').trim()
}

const launch = () =>
  chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
  })

test('the review build never shows the page of the game before its own', async ({ baseURL }) => {
  test.setTimeout(60_000)
  const pages = await finishedPages(baseURL, ['Party'])
  const first = compile()
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await serve(page, pages)
    const url = baseURL + '/native-screens.html?view=Party'
    await page.goto(url)
    await expect(page.locator('meridian-screen')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-meridian-build', first)
    expect(await exposed(page)).toBe(0)
    // The browser still has the script of the first build. The loader brings the newer one.
    const second = compile()
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-meridian-build', second)
    await expect(page.locator('meridian-screen')).toBeVisible()
    expect(await exposed(page)).toBe(0)
  } finally {
    await browser.close()
  }
})

test('updates the approved review UI in place and leaves the native form intact', async ({
  baseURL,
}) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
  const origin = baseURL
  test.setTimeout(60_000)
  const first = compile()
  const browser = await launch()
  try {
    const page = await browser.newPage()
    const errors: Error[] = []
    page.on('pageerror', (error) => errors.push(error))
    await page.goto(origin + '/native-items.html')
    const root = page.locator('html')
    await expect(root).toHaveAttribute('data-meridian-build', first)
    await expect(page.locator('meridian-deck')).toHaveCount(1)
    const update = (build: string, host = origin, inspectOnly = false) =>
      page.evaluate(
        `(${requestReview.toString()})(${JSON.stringify(build)},${JSON.stringify(host)},${inspectOnly})`,
      )
    await expect(update(first)).resolves.toBe('wrong-screen')
    await page.evaluate(() => history.replaceState(null, '', '/members/inventory2/'))
    await expect(update(first, 'https://www.swcombine.com')).resolves.toBe('wrong-screen')
    await expect(update(first)).resolves.toBe('current')
    await expect(update(first, origin, true)).resolves.toBe('verified')
    const navigation = page.getByRole('button', { name: 'Navigate' })
    await navigation.press('Enter')
    await page.getByRole('searchbox', { name: 'Find a destination' }).blur()
    await expect(update('changed')).resolves.toBe('busy')
    await page.keyboard.press('Escape')
    await expect(navigation).toBeFocused()
    const search = page.getByRole('searchbox')
    await search.fill('Beacon')
    await expect(update('changed')).resolves.toBe('busy')
    await expect(search).toHaveValue('Beacon')
    await search.fill('')
    const row = page.locator('input.id-selector').first()
    await row.check()
    const note = await infotext(page)
    await note.fill('Unsubmitted words')
    // The dock keeps the field in view, so the page has to be scrolled here on purpose.
    await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }))
    const position = await page.evaluate(() => window.scrollY)
    expect(position).toBeGreaterThan(0)
    const navigations: string[] = []
    page.on('framenavigated', (frame) => navigations.push(frame.url()))
    const second = compile()
    expect(second).not.toBe(first)
    await expect(update(second, origin, true)).resolves.toBe('stale')
    await expect(root).toHaveAttribute('data-meridian-build', first)
    await expect(update(second)).resolves.toBe('updated')
    await expect(update(second, origin, true)).resolves.toBe('verified')
    await expect(root).toHaveAttribute('data-meridian-build', second)
    await expect(page.locator('meridian-deck')).toHaveCount(1)
    await expect(
      page
        .locator('tr.inventory_entity_row')
        .first()
        .getByRole('button', { name: /Inspect/ }),
    ).toHaveCount(1)
    await expect(note).toBeFocused()
    await expect(note).toHaveValue('Unsubmitted words')
    await expect(row).toBeChecked()
    expect(await page.evaluate(() => window.scrollY)).toBe(position)
    expect(navigations).toEqual([])

    await page.goto(origin + '/native-items.html?view=Equipment')
    await expect(root).toHaveAttribute('data-meridian-build', second)
    await expect(update(second, origin, true)).resolves.toBe('wrong-screen')
    await page.locator('.menu a[href="?view=Equipment"]').evaluate((el) => {
      const route = '/members/position/?action=Equipment'
      el.setAttribute('href', route)
      history.replaceState(null, '', route)
    })
    await expect(page.locator('.menu a[data-meridian-current]')).toHaveText('Equipment')
    await expect(update(second, origin, true)).resolves.toBe('equipment')
    const equipmentForm = page.getByRole('searchbox', { name: 'Filter nearby equipment' })
    await equipmentForm.fill('survey')
    const third = compile()
    await expect(update(third)).resolves.toBe('updated')
    await expect(update(third, origin, true)).resolves.toBe('equipment')
    await expect(equipmentForm).toBeFocused()
    await expect(equipmentForm).toHaveValue('survey')
    await page.evaluate(() => history.replaceState(null, '', '?action=Equipment&extra=1'))
    await expect(update(third)).resolves.toBe('wrong-screen')
    expect(errors).toEqual([])
  } finally {
    await browser.close()
  }
})
