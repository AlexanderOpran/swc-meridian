import { expect, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

/** The nine lists beside Ships and Items, with the empty message of each. */
const lists = [
  ['Vehicles', 'Vehicles'],
  ['Droids', 'Droids'],
  ['NPCs', 'NPCs'],
  ['Creatures', 'Creatures'],
  ['Stations', 'Stations'],
  ['Facilities', 'Facilities'],
  ['Cities', 'Cities'],
  ['Planets', 'Planets'],
  ['RawMaterials', 'Raw Materials'],
] as const

const address = (type: string, scenario = '') =>
  `/native-screens.html?entityType=${type}${scenario && '&case=' + scenario}`
const screen = (page: Page) => page.locator('meridian-screen')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const [type, name] of lists)
  test(`${name} opens as a list like Ships, also without entries`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(address(type))
    await expect(screen(page).getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.locator('#inventory-form')).toBeHidden()
    const rows = await page.locator('#inventory-form .id-selector').count()
    // Up to three entries are shown as cards instead of rows.
    await expect(screen(page).locator('.row-open, .cards > *')).toHaveCount(rows)
    await audit(page, 'meridian-screen')
    await page.setViewportSize(compact)
    expect(await sideways(page)).toBeLessThanOrEqual(0)

    await page.goto(address(type, 'empty'))
    await expect(screen(page).locator('.empty-view .free-slots .station')).toBeVisible()
    await expect(screen(page).locator('.empty-view .lead')).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })

test('a droid is read, selected and handed over like a ship', async ({ page }) => {
  await page.goto(address('Droids'))
  const first = screen(page).locator('.row-open').first()
  const name = await page.locator('#inventory-form tr[data-name]').first().getAttribute('data-name')
  await expect(first).toContainText(name ?? '-')
  await screen(page)
    .getByRole('checkbox', { name: `Select ${name}`, exact: true })
    .check({ force: true })
  await expect(page.locator('#inventory-form .id-selector:checked')).toHaveCount(1)
  await first.click()
  await expect(page.getByRole('dialog', { name: 'Droid details' })).toBeVisible()
})
