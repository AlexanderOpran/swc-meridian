import { expect, type Locator, type Page } from '@playwright/test'
import { button, compact, test } from './fixture'

const items = '/native-items.html'
const rail = (page: Page) => page.locator('meridian-stations')
const numbers = (page: Page) => rail(page).locator('kbd')
/** The keys as they are drawn. They are no part of a link's text. */
const keysOf = (keys: Locator) =>
  keys.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-keys')))
const places = (page: Page) =>
  rail(page)
    .getByRole('link')
    .evaluateAll((links) =>
      links.map((link) => {
        const { x, y, width, height } = link.getBoundingClientRect()
        return [x, y, width, height]
      }),
    )
/** Counts the pages that the browser opens from now on. */
function visits(page: Page) {
  const opened: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest()) opened.push(request.url())
  })
  return opened
}

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  test(`Alt numbers the rail and a number opens one station in ${theme}`, async ({
    page,
    extension,
  }) => {
    await extension.theme(theme, page)
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(items)
    await expect(rail(page).getByRole('link', { name: 'Ships' })).toBeVisible()
    await expect(numbers(page).first()).toHaveCSS('opacity', '0')
    const before = await places(page)
    await page.keyboard.down('Alt')
    await expect(numbers(page).first()).toHaveCSS('opacity', '1')
    expect(await keysOf(numbers(page))).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9'])
    expect(await places(page)).toEqual(before)
    await page.keyboard.up('Alt')
    await expect(numbers(page).first()).toHaveCSS('opacity', '0')
    const opened = visits(page)
    await page.keyboard.press('Alt+Digit5')
    await expect(page).toHaveURL(/Ships/)
    expect(opened).toHaveLength(1)
  })

test('a number does nothing while the player writes, and none without the rail', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/native-screens.html?view=Vendors')
  await expect(rail(page).getByRole('link', { name: 'Ships' })).toBeVisible()
  const opened = visits(page)
  await page.locator('.swc-content-left').getByRole('textbox', { name: 'Name' }).focus()
  await page.keyboard.press('Alt+Digit5')
  expect(opened).toEqual([])
  await page.setViewportSize(compact)
  await expect(rail(page).getByRole('link', { name: 'Ships' })).toBeHidden()
  await page.locator('body').press('Alt+Digit5')
  expect(opened).toEqual([])
})

test('Navigate names the number of each station', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(items)
  await button(page, 'Navigate').click()
  const directory = page.getByRole('navigation', { name: 'Game destinations' })
  // Items is open, so it needs no key.
  await expect(directory.locator('.route-key')).toHaveCount(8)
  expect(await keysOf(directory.locator('.route-key'))).toEqual(
    [1, 2, 3, 5, 6, 7, 8, 9].map((number) => `Alt ${number}`),
  )
  await expect(directory.getByRole('link', { name: 'Ships', exact: true })).toHaveAttribute(
    'aria-keyshortcuts',
    'Alt+5',
  )
})
