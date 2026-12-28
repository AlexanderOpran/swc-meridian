import { expect, type Page } from '@playwright/test'
import { audit, button, capture, compact, test } from './fixture'

const menu = (page: Page) => page.locator('.swc-content-rightmenu')
const themes = ['Nightwatch', 'Daywatch', 'Eclipse'] as const
const sizes = [{ width: 1366, height: 768 }, compact]

for (const theme of themes)
  for (const viewport of sizes)
    test(`the game's menu reads as one list in ${theme} at ${viewport.width}`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto('/native-screens.html?view=Items')
      await button(page, 'Game menu').press('Enter')
      const links = menu(page).locator('#inventorypersonal').getByRole('link')
      await expect(links.first()).toBeVisible()

      // The game opens this list beside its menu. Here it is below its heading, inside the panel.
      const inner = links.filter({ hasText: 'Station Permissions' })
      await expect(inner).toBeVisible()
      const [outer, nested, panel] = await Promise.all([
        links.filter({ hasText: /^Permissions$/ }).boundingBox(),
        inner.boundingBox(),
        menu(page).boundingBox(),
      ])
      if (!outer || !nested || !panel) throw new Error('Expected the menu and both links')
      expect(nested.y).toBeGreaterThanOrEqual(outer.y + outer.height - 1)
      expect(nested.x + nested.width).toBeLessThanOrEqual(panel.x + panel.width)
      await inner.click({ trial: true })
      await audit(page, 'meridian-bridge')
      await capture(page, `menu-${theme.toLowerCase()}-${viewport.width}`)
    })

test('the four parts of the menu stay the game’s own switches', async ({ page }) => {
  await page.goto('/native-screens.html?view=Items')
  await button(page, 'Game menu').press('Enter')
  const parts = menu(page).locator('.menuswapper > li')
  await expect(parts).toHaveCount(4)
  const open = menu(page).locator('.menuswapper > .selected')
  const before = await open.getAttribute('data-menu-target')
  const other = parts.filter({ hasNot: page.locator('.selected') }).last()
  await other.click()
  await expect(open).toHaveCount(1)
  expect(await open.getAttribute('data-menu-target')).not.toBe(before)
  // The switch is part of the panel, so it doesn't close the menu.
  await expect(button(page, 'Game menu')).toHaveAttribute('aria-expanded', 'true')
})

test('the faction’s gear fills the menu and leaves the player’s own on the rail', async ({
  page,
}) => {
  await page.goto('/native-screens.html?view=Items')
  const rail = page.getByRole('navigation', { name: 'Quick access' })
  const own = () =>
    rail
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')]))
  await expect(rail.getByRole('link', { name: 'Ships' })).toBeVisible()
  const before = await own()

  await button(page, 'Game menu').press('Enter')
  await menu(page).locator('#inventorypersonal').getByText('Faction', { exact: true }).click()
  await expect(menu(page).locator('#inventoryfaction')).toBeVisible()
  await expect(menu(page).getByText('Access Denied')).toBeVisible()
  expect(await own()).toEqual(before)

  await menu(page).locator('#inventoryfaction').getByText('Personal', { exact: true }).click()
  await expect(menu(page).locator('#inventorypersonal')).toBeVisible()
  expect(await own()).toEqual(before)
})

for (const theme of themes)
  test(`a page without a screen keeps its layout and reads well in ${theme}`, async ({
    page,
    extension,
  }) => {
    await extension.theme(theme, page)
    await page.goto('/native-screens.html?view=Character')
    const original = button(page, 'Original page')
    await original.click()
    await expect(original).toHaveAttribute('aria-pressed', 'true')
    const column = page.locator('.swc-content-left')
    // Players use light text colors on these pages, so the background is dark in every theme.
    const ground = await column.evaluate((node) => {
      const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      if (!paint) throw new Error('Expected a canvas')
      paint.fillStyle = getComputedStyle(node).backgroundColor
      paint.fillRect(0, 0, 1, 1)
      return Math.max(...paint.getImageData(0, 0, 1, 1).data.slice(0, 3))
    })
    expect(ground).toBeLessThan(90)
    expect(await column.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThan(1)
    await capture(page, `original-${theme.toLowerCase()}`)
  })
