import { expect } from '@playwright/test'
import { audit, compact, test } from './fixture'

const screens = [
  ['Messages', '&case=empty', 'No messages here.'],
  ['Events', '&case=empty', 'No events in this list.'],
  ['Market', '&case=empty', 'No vehicles are listed.'],
  ['Party', '&case=solo', 'Nobody else is at the same location as you.'],
  ['Weapons Targeting', '&case=empty', 'There are no targets near you.'],
  ['Equipment', '&case=empty', 'The game lists no gear here.'],
] as const

for (const [name, scenario, words] of screens)
  test(`${name} without entries looks like every other empty list`, async ({ page }) => {
    await page.goto(`/native-screens.html?view=${encodeURIComponent(name)}${scenario}`)
    const empty = page.locator('meridian-screen .empty-view')
    await expect(empty).toHaveCount(1)
    await expect(empty.locator('.lead')).toHaveText(words)
    await expect(empty.locator('.free-slots .station')).toBeVisible()
    await audit(page, 'meridian-screen')
    await page.setViewportSize(compact)
    await expect(empty.locator('.lead')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0)
  })

test('Party shows no orders while there is nobody to give them to', async ({ page }) => {
  const orders = page.locator('meridian-screen').getByText('With selected')
  await page.goto('/native-screens.html?view=Party')
  await expect(orders).toBeVisible()
  await page.goto('/native-screens.html?view=Party&case=solo')
  await expect(page.locator('meridian-screen .empty-view')).toBeVisible()
  await expect(orders).toHaveCount(0)
})
