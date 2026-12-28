import { expect, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=NPC Control'
const card = (page: Page, name: string) => page.getByRole('article', { name, exact: true })

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`NPC Control is readable in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.locator('#mainView')).toBeHidden()
      await expect(page.locator('meridian-screen article')).toHaveCount(4)
      await audit(page, 'meridian-screen')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('an NPC shows its gear, its free places and its load', async ({ page }) => {
  await page.goto(url)
  const rusk = card(page, 'Rusk Adair')
  await expect(rusk.getByRole('heading', { name: 'Worn 7' })).toBeVisible()
  await expect(rusk.getByRole('listitem').filter({ hasText: 'Dock Carbine' })).toContainText(
    'Primary',
  )
  await expect(rusk.getByRole('meter', { name: 'Weight' })).toHaveAttribute(
    'aria-valuetext',
    '22.8 of 70 kg',
  )
  await expect(card(page, 'Teo Lindqvist')).toContainText('Teo Lindqvist wears no gear.')
  // The link is the one of the original page.
  const manage = rusk.getByRole('link', { name: 'Manage items of Rusk Adair' })
  const own = page.locator('#mainView .item_box').first()
  expect(
    await own.locator('a').evaluateAll((all: HTMLAnchorElement[]) => all.map((a) => a.href)),
  ).toContain(await manage.evaluate((a: HTMLAnchorElement) => a.href))
})

test('pointing at a piece of gear lights its place on the figure', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  const rusk = card(page, 'Rusk Adair')
  await expect(rusk.locator('.mannequin .aimed')).toHaveCount(0)
  await rusk.getByRole('listitem').filter({ hasText: 'Plate Vest' }).hover()
  await expect(rusk.locator('.mannequin .aimed').first()).toBeAttached()
})

test('a party without NPCs says so', async ({ page }) => {
  await page.goto(url + '&case=empty')
  await expect(page.locator('meridian-screen .empty-view .lead')).toHaveText(
    'There are no NPCs in your party.',
  )
})
