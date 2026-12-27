import { expect } from '@playwright/test'
import {
  audit,
  button,
  capture,
  closeLog,
  compact,
  expectAlignedColumns,
  inventory,
  select,
  test,
  viewports,
} from './fixture'

for (const viewport of viewports) {
  test(`selection and inspection at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await inventory(page)
    const form = page.getByRole('form', { name: 'Ship inventory' })
    const detail = page.getByRole('complementary', { name: 'Ship details' })
    await expect(select(page, 'Hearthwake')).toBeDisabled()
    await select(page, 'Aster Vale').check()
    await select(page, 'A Weight of Stars').check()
    await expect(select(page, 'all ships')).toBeChecked({ indeterminate: true })
    await expect(page.getByText('2 selected', { exact: true })).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    await capture(page, `inventory-${viewport.width}`)
    if (viewport.width === compact.width) {
      await expect(detail).toBeHidden()
      await audit(page, 'meridian-deck', 'meridian-filters')
    } else {
      await expect(detail.getByRole('heading')).toHaveText('Aster Vale')
      const formEdge = await form.evaluate((node) => node.getBoundingClientRect().right)
      const panelEdge = await detail.evaluate((node) => node.getBoundingClientRect().left)
      expect(formEdge).toBeLessThanOrEqual(panelEdge)
      await expectAlignedColumns(form.locator('tbody tr'))
    }

    await button(page, 'Inspect A Weight of Stars').click()
    await expect(detail.getByRole('heading')).toHaveText('A Weight of Stars')
    await expect(detail.getByText('Hull damage')).toBeVisible()
    await expect(detail.getByText('48/100')).toBeVisible()
    await capture(page, `damage-${viewport.width}`)
    if (viewport.width === compact.width) {
      await expect(form).toBeHidden()
      await audit(page, 'meridian-inspector')
    } else if (viewport.width === 1366) {
      await audit(page, 'meridian-deck', 'meridian-filters', 'meridian-inspector')
    }
    await button(page, 'Next ship').press('Enter')
    await expect(detail.getByRole('heading')).toHaveText('Northern Atlas')
    await page.keyboard.press('Escape')
    await expect(button(page, 'Inspect A Weight of Stars')).toBeFocused()
    await expect(select(page, 'Aster Vale')).toBeChecked()
    await expect(select(page, 'A Weight of Stars')).toBeChecked()
    await expect(select(page, 'Northern Atlas')).not.toBeChecked()
  })
}

test('real 200% browser zoom keeps long names and native controls reachable', async ({
  page,
  extension,
}) => {
  await inventory(page)
  await extension.zoom200(page)
  await page.getByRole('searchbox', { name: 'Find a ship' }).fill('ShipyardNine')
  const long = page.getByRole('button', { name: /^Inspect ShipyardNine/ })
  await expect(long).toBeInViewport()
  await capture(page, 'zoom-200')
  await long.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^ShipyardNine/)
  await capture(page, 'detail-zoom-200')
  await button(page, 'Back to ships').click()
  await expect(long).toBeFocused()
  await page.getByRole('textbox', { name: 'Group name' }).fill('Long patrol')
})

test('filters and comparison preserve hidden selections and native action scope', async ({
  page,
}) => {
  await inventory(page)
  const rows = page.getByRole('button', { name: /^Inspect / })
  const search = page.getByRole('searchbox', { name: 'Find a ship' })
  const status = page.getByRole('combobox', { name: 'Filter by status' })
  await select(page, 'Aster Vale').check()
  await select(page, 'A Weight of Stars').check()
  await status.selectOption({ label: 'Hull damage' })
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('2 selected (1 hidden)')).toBeVisible()
  await search.fill('Weight of Stars')
  await expect(rows).toHaveCount(1)
  await page.getByRole('textbox', { name: 'Group name' }).fill('Maintenance')
  await button(page, 'Assign group to selection').click()
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toHaveText(
    'Assigned 2 selected ships to Maintenance.',
  )
  await search.fill('No such ship')
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('No ships match these filters.')).toBeVisible()
  await button(page, 'Clear filters').click()
  await expect(rows).toHaveCount(24)
  await button(page, 'Compare').click()
  await expect(rows).toHaveCount(2)
  await expect(button(page, 'Inspect Aster Vale')).toBeVisible()
  await expect(button(page, 'Inspect A Weight of Stars')).toBeVisible()
  await button(page, 'Show all').click()
  await select(page, 'all ships').check()
  await expect(page.getByText('23 selected', { exact: true })).toBeVisible()
  await expect(select(page, 'Hearthwake')).not.toBeChecked()
})

test('a partial native refresh updates the open ship without replacing untouched controls', async ({
  page,
}) => {
  await inventory(page)
  const untouched = button(page, 'Inspect Pale Horizon')
  const before = await untouched.elementHandle()
  await select(page, 'Gilded Meridian').check()
  const field = page.getByRole('textbox', { name: 'Group name' })
  await field.fill('Working group')
  await button(page, 'Simulate update').click()
  const detail = page.getByRole('complementary')
  await expect(detail.getByText('41/100')).toBeVisible()
  await expect(detail.getByText('Hull damage')).toBeVisible()
  await expect(button(page, 'Inspect Uncharted Waters')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(25)
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toContainText('updated')
  expect(await untouched.evaluate((node, old) => node === old, before)).toBe(true)
  await expect(field).toHaveValue('Working group')
  await expect(select(page, 'Gilded Meridian')).toBeChecked()
  await page.evaluate(() => window.scrollTo(0, 0))
  await capture(page, 'partial-update')
})

test('missing columns fall back to the original form and empty inventory stays distinct', async ({
  page,
}) => {
  await page.goto('/native.html?case=missing')
  await expect(button(page, 'Captain’s Log')).toBeVisible()
  await expect(
    page.locator('meridian-inspector, meridian-filters, [data-meridian-ships]'),
  ).toHaveCount(0)
  await expect(page.getByRole('table', { name: 'Ships' })).toBeVisible()
  await select(page, 'Aster Vale').check()
  await expect(button(page, 'Assign group to selection')).toBeEnabled()
  await page.getByRole('link', { name: 'Empty inventory' }).click()
  await expect(page.getByText('No ships in this inventory.')).toBeVisible()
  await expect(select(page, 'all ships')).toBeDisabled()
  await expect(page.getByRole('complementary')).toHaveCount(0)
  await capture(page, 'empty')
})

test('native navigation and the log stay reachable by keyboard across destinations', async ({
  page,
  extension,
}) => {
  await inventory(page)
  const travel = page.getByRole('link', { name: 'Travel' })
  await expect(page.getByRole('link', { name: 'Inventory', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Overview' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Inventory', exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(travel).toBeFocused()
  await expect(travel).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Travel' })).toBeVisible()
  await expect(travel).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('meridian-inspector')).toHaveCount(0)
  const log = await extension.launchLog(button(page, 'Captain’s Log'))
  await expect(log.getByRole('heading', { name: 'Captain’s Log' })).toBeVisible()
  await closeLog(log)
  await page.getByRole('link', { name: 'Return to ship inventory' }).press('Enter')
  await expect(button(page, 'Inspect Aster Vale')).toHaveCount(1)
})
