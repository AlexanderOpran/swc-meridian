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
    await expect(detail).toHaveCount(0)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await expect(form.locator('[aria-current=true]')).toHaveCount(0)
    await capture(page, `inventory-${viewport.width}`)
    if (viewport.width === compact.width) {
      await audit(page, 'meridian-deck', 'meridian-filters')
    } else {
      await expectAlignedColumns(form.locator('tbody tr'))
    }

    const trigger = button(page, 'Inspect A Weight of Stars')
    await trigger.scrollIntoViewIfNeeded()
    const formBox = await form.boundingBox()
    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(detail.getByRole('heading')).toHaveText('A Weight of Stars')
    await expect(detail.getByText('Hull damage')).toBeVisible()
    await expect(detail.getByText('48/100')).toBeVisible()
    await expect(detail.getByText('Selected for actions', { exact: true })).toBeVisible()
    await expect(form).toBeVisible()
    expect(await form.boundingBox()).toEqual(formBox)
    const popover = page.locator('meridian-inspector :popover-open')
    await expect(popover).toBeInViewport({ ratio: 1 })
    await capture(page, `damage-${viewport.width}`)
    if (viewport.width === compact.width) {
      await expect(popover).toHaveAttribute('data-sheet', '')
      expect(await popover.evaluate((node) => node.getBoundingClientRect().bottom)).toBe(
        viewport.height,
      )
      await audit(page, 'meridian-inspector')
    } else {
      await expect(popover).toHaveAttribute('data-placement', 'left')
      const panelEdge = await popover.evaluate((node) => node.getBoundingClientRect().right)
      const openerEdge = await trigger.evaluate((node) => node.getBoundingClientRect().left)
      expect(panelEdge).toBeLessThan(openerEdge)
      if (viewport.width === 1366)
        await audit(page, 'meridian-deck', 'meridian-filters', 'meridian-inspector')
    }
    await button(page, 'Next ship').press('Enter')
    await expect(detail.getByRole('heading')).toHaveText('Northern Atlas')
    await expect(detail.getByText('Not selected for actions')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(popover).toHaveCount(0)
    await expect(select(page, 'Aster Vale')).toBeChecked()
    await expect(select(page, 'A Weight of Stars')).toBeChecked()
    await expect(select(page, 'Northern Atlas')).not.toBeChecked()
  })
}

test('ship previews follow mouse and keyboard intent without selecting or taking focus', async ({
  page,
}) => {
  await inventory(page)
  // A first movement needs a place to come from. Without one it looks like a resting pointer.
  await page.mouse.move(1, 1)
  const tooltip = page.getByRole('tooltip')
  const trigger = button(page, 'Inspect A Weight of Stars')
  const damage = select(page, 'A Weight of Stars')
  const thumbnail = page.getByRole('row').filter({ has: trigger }).locator('canvas')
  await thumbnail.hover()
  await expect(tooltip).toHaveAttribute('data-placement', 'right')
  await expect(tooltip).toContainText('Hull damage')
  await expect(tooltip).toContainText('48/100')
  await expect(tooltip.getByRole('button')).toHaveCount(0)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(damage).not.toBeChecked()
  await tooltip.hover()
  // Keep the pointer over the tooltip past the trigger's departure grace period.
  await page.waitForTimeout(300)
  await expect(tooltip).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(tooltip).toHaveCount(0)

  await trigger.hover()
  await expect(tooltip).toHaveAttribute('data-placement', 'left')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await page.mouse.move(0, 0)
  await damage.focus()
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAccessibleDescription(/Hull damage/)
  await expect(tooltip).toContainText('A Weight of Stars')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Close details')).toBeFocused()
  await expect(tooltip).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(tooltip).toHaveCount(0)
  await thumbnail.click()
  await expect(page.getByRole('complementary').getByRole('heading')).toHaveText('A Weight of Stars')
  await select(page, 'Aster Vale').check()
  await expect(select(page, 'Aster Vale')).toBeFocused()
  await expect(page.getByRole('complementary')).toHaveCount(0)
  await expect(damage).not.toBeChecked()
})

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
  await expect(page.getByRole('complementary').getByRole('heading')).toHaveText(/^ShipyardNine/)
  await expect(page.locator('meridian-inspector :popover-open')).toBeInViewport({ ratio: 1 })
  await capture(page, 'detail-zoom-200')
  await button(page, 'Close details').click()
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
  await button(page, 'Inspect Aster Vale').click()
  const detail = page.getByRole('complementary')
  await expect(detail.getByText('98/100')).toBeVisible()
  // A native refresh does not dispatch an outside pointerdown on the popup.
  await button(page, 'Simulate update').dispatchEvent('click')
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
  await page.keyboard.press('Escape')
  await expect(button(page, 'Inspect Aster Vale')).toBeFocused()
})

test('a cloned opener reconnects once and never steals the active editor', async ({ page }) => {
  await inventory(page)
  const trigger = button(page, 'Inspect Aster Vale')
  const row = page.getByRole('row').filter({ has: trigger })
  const detail = page.getByRole('complementary', { name: 'Ship details' })
  const field = page.getByRole('textbox', { name: 'Group name' })
  await trigger.press('Enter')
  await expect(detail.getByText('98/100')).toBeVisible()
  await field.fill('New patrol')
  await row.evaluate((original) => {
    const replacement = original.cloneNode(true)
    if (!(replacement instanceof HTMLTableRowElement)) throw new Error('Missing fixture row')
    const hull = replacement.querySelector('[data-meridian-cell="hull"]')
    if (!hull) throw new Error('Missing hull cell')
    hull.textContent = '87/100'
    original.replaceWith(replacement)
  })
  await expect(detail.getByText('87/100')).toBeVisible()
  await expect(trigger).toHaveCount(1)
  await expect(field).toBeFocused()
  await field.press('Escape')
  await expect(detail).toBeVisible()
  await row.evaluate((current) => current.remove())
  await expect(detail).toHaveCount(0)
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('New patrol')
  await expect(button(page, 'Inspect Gilded Meridian')).toHaveAttribute('aria-expanded', 'false')
})

test('missing columns fall back to the original form and empty inventory stays distinct', async ({
  page,
}) => {
  await page.goto('/native.html?case=missing')
  await expect(button(page, 'Personal Notes')).toBeVisible()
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

test('native navigation and the notes stay reachable by keyboard across destinations', async ({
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
  const log = await extension.launchLog(button(page, 'Personal Notes'))
  await expect(log.getByRole('heading', { name: 'Personal Notes' })).toBeVisible()
  await closeLog(log)
  await page.getByRole('link', { name: 'Return to ship inventory' }).press('Enter')
  await expect(button(page, 'Inspect Aster Vale')).toHaveCount(1)
})
