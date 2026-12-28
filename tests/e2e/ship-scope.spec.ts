import { expect } from '@playwright/test'
import { audit, button, compact, inventory, select, test } from './fixture'

test('filtered Select all describes the native scope before and after selection', async ({
  page,
}) => {
  await inventory(page)
  await page.getByRole('combobox', { name: 'Filter by status' }).selectOption('Hull damage')
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(3)

  const all = select(page, 'all ships')
  const scope = 'Select all affects 23 ships, including 20 hidden.'
  await expect(page.getByText(scope)).toBeVisible()
  await expect(all).toHaveAccessibleDescription(scope)
  await all.press('Space')
  await expect(all).toBeChecked()
  await expect(all).toHaveAccessibleDescription('Clear all affects 23 ships, including 20 hidden.')
  const warning = '23 ships selected, including 20 hidden.'
  await expect(page.getByText(warning)).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Selected ships (23)' }),
  ).toHaveAccessibleDescription(warning)
  await audit(page, 'meridian-filters')
  await page.getByRole('textbox', { name: 'Group name' }).fill('Patrol')
  await button(page, 'Assign group to selection').click()
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toHaveText(
    'Assigned 23 selected ships to Patrol.',
  )
  await all.uncheck()
  await expect(page.getByText(warning)).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Filter by status' }).selectOption('')
  await expect(page.getByText(scope)).toHaveCount(0)
  await expect(all).toHaveAccessibleDescription('')
})

test('comparison includes hidden selections and restores the original search and status', async ({
  page,
}) => {
  await inventory(page)
  const search = page.getByRole('searchbox')
  const status = page.getByRole('combobox', { name: 'Filter by status' })
  const rows = page.getByRole('button', { name: /^Inspect / })
  await select(page, 'Aster Vale').check()
  await select(page, 'A Weight of Stars').check()
  await status.selectOption('Hull damage')
  await search.fill('weight')
  await button(page, 'Compare selected').click()
  await expect(rows).toHaveCount(2)
  await search.fill('Aster')
  await expect(rows).toHaveCount(1)
  await button(page, 'Back to results').click()
  await expect(search).toHaveValue('weight')
  await expect(status).toHaveValue('Hull damage')
  await expect(button(page, 'Inspect A Weight of Stars')).toBeVisible()
  await expect(rows).toHaveCount(1)

  await button(page, 'Compare selected').click()
  await select(page, 'Aster Vale').uncheck()
  await select(page, 'A Weight of Stars').uncheck()
  await expect(search).toHaveValue('weight')
  await expect(status).toHaveValue('Hull damage')
  await expect(rows).toHaveCount(1)
})

test('keyboard inspection reaches details right away and returns to the original row', async ({
  page,
}) => {
  await inventory(page)
  const trigger = button(page, 'Inspect Blue Noon')
  await trigger.focus()
  const before = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('Enter')
  await expect(button(page, 'Close details')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Open Personal Notes')).toBeFocused()
  await button(page, 'Next ship').press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('complementary').getByRole('heading')).toHaveText('Quartet')
  await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }))
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before)
})

test('closing the side panel at the end of the list keeps the originating row in place', async ({
  page,
}) => {
  await inventory(page)
  const trigger = button(page, 'Inspect The Night Watch')
  await trigger.focus()
  // Long names can use fewer lines once the panel closes, shortening the document.
  const rowTop = () => trigger.evaluate((node) => node.getBoundingClientRect().top)
  const before = await rowTop()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Close details')).toBeFocused()
  await button(page, 'Next ship').press('Enter')
  await expect(button(page, 'Previous ship')).toBeFocused()
  await expect(page.getByRole('complementary').getByRole('heading')).toHaveText('After the Storm')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  expect(Math.abs((await rowTop()) - before)).toBeLessThan(1)
})

test('compact inspection identifies whether the current ship is selected for actions', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  await inventory(page)
  await select(page, 'Aster Vale').check()
  await button(page, 'Inspect Aster Vale').click()
  const detail = page.getByRole('complementary', { name: 'Ship details' })
  await expect(detail.getByText('Selected for actions', { exact: true })).toBeVisible()
  await button(page, 'Next ship').click()
  await expect(detail.getByText('Not selected for actions')).toBeVisible()
  await button(page, 'Back to ships').click()
  await expect(select(page, 'Aster Vale')).toBeChecked()
  await expect(select(page, 'Gilded Meridian')).not.toBeChecked()
})
