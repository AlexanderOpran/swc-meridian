import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { compact, test, viewports } from './fixture'

const vendors = '/native-screens.html?view=Vendors'
const area = (page: Page) => page.locator('.swc-content-left')
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of viewports)
    test(`a page without a screen is readable in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(vendors)
      await expect(area(page).locator('[data-meridian-current]')).toHaveText('Manage Vendors')
      await expect(page.locator('meridian-screen')).toHaveCount(0)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      // The structure is the game's own. Only the colors come from Meridian.
      const { passes, violations } = await new AxeBuilder({ page })
        .include('.swc-content-left')
        .withRules(['color-contrast'])
        .analyze()
      expect(passes).toHaveLength(1)
      expect(violations.flatMap(({ nodes }) => nodes.map(({ html }) => html))).toEqual([])
    })

test('the form of such a page is the game’s own and answers once', async ({ page }) => {
  await page.goto(vendors)
  await expect(area(page).locator('[data-meridian-current]')).toBeVisible()
  const name = area(page).getByRole('textbox', { name: 'Name' })
  await name.fill('Lantern Goods')
  const pick = area(page).getByRole('checkbox', { name: 'The Low Lantern' })
  await pick.check()
  await area(page).getByRole('radio', { name: 'Sell to friends only' }).check()
  await expect(area(page).getByRole('radio', { name: 'Sell to everybody' })).not.toBeChecked()
  await area(page).evaluate((node) => {
    node.dataset.sent = '0'
    node.addEventListener('submit', () => {
      node.dataset.sent = String(Number(node.dataset.sent) + 1)
    })
  })
  await area(page).getByRole('button', { name: 'Open Vendor' }).click()
  await expect(area(page).locator('.flash-msg')).toHaveText('Your new vendor is open for business.')
  await expect(area(page)).toHaveAttribute('data-sent', '1')
  await expect(name).toHaveValue('Lantern Goods')
  await expect(pick).toBeChecked()
})

test('on a phone a wide list scrolls in its panel', async ({ page }) => {
  await page.setViewportSize(compact)
  await page.goto(vendors)
  const panel = area(page).locator('.tablecell').filter({ hasText: 'Your Vendors' })
  await expect(area(page).locator('[data-meridian-current]')).toBeVisible()
  await panel.evaluate((node) => node.scrollTo(node.scrollWidth, 0))
  await expect(panel.getByText('38 / 60')).toBeInViewport({ ratio: 1 })
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})
