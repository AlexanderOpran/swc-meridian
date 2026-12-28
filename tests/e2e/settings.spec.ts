import { expect } from '@playwright/test'
import { audit, button, capture, compact, inventory, select, test } from './fixture'

const popupSize = { width: 360, height: 520 }

test('master switch restores original controls and event handlers in every tab', async ({
  page,
  context,
  extension,
}) => {
  const popup = await extension.open('popup')
  await popup.setViewportSize(popupSize)
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  const visuals = popup.getByRole('switch', { name: 'Visual redesign' })
  const tools = popup.getByRole('switch', { name: 'Personal Notes' })
  await expect(master).toBeChecked()
  await capture(popup, 'settings')
  await audit(popup, 'button[aria-label="Meridian enabled"]')

  // Holds the game's own controls and an input from before Meridian is turned on.
  await master.press('Space')
  await expect(master).not.toBeChecked()
  const second = await context.newPage()
  await Promise.all([page.goto('/native.html'), second.goto('/native.html')])
  const check = page.getByRole('checkbox', { name: 'Select Aster Vale' })
  const field = page.getByRole('textbox', { name: 'Group name' })
  const originalCheck = await check.elementHandle()
  const originalField = await field.elementHandle()
  const submit = button(page, 'Assign group to selection')
  await expect(submit).toBeDisabled()
  await check.check()
  await page.getByRole('checkbox', { name: 'Select Gilded Meridian' }).check()
  await submit.click()
  await expect(field).toBeFocused()
  await field.fill('Return convoy')
  await master.press('Space')
  await expect(page.getByText('2 selected', { exact: true })).toBeVisible()
  await expect(button(second, 'Inspect Aster Vale')).toBeVisible()

  async function cycle() {
    await master.press('Space')
    await expect(master).not.toBeChecked()
    await expect(visuals).toBeDisabled()
    await expect(tools).toBeDisabled()
    await expect(popup.getByRole('radio', { name: 'Daywatch' })).toBeDisabled()
    await expect(master).toBeFocused()
    const remnants =
      'meridian-deck, meridian-inspector, meridian-filters, meridian-brand, [data-meridian-ui], [data-meridian-owned], [data-meridian-cell]'
    await expect(page.locator(remnants)).toHaveCount(0)
    await expect(second.locator(remnants)).toHaveCount(0)
    await expect(field).toHaveValue('Return convoy')
    await expect(check).toBeChecked()
    await popup.reload()
    await expect(master).toBeEnabled()
    await expect(master).not.toBeChecked()
    await master.press('Space')
    await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(24)
    await expect(second.getByRole('button', { name: /^Inspect / })).toHaveCount(24)
    await expect(button(page, 'Personal Notes')).toHaveCount(1)
  }
  await cycle()
  await cycle()
  expect(await check.evaluate((node, old) => node === old, originalCheck)).toBe(true)
  expect(await field.evaluate((node, old) => node === old, originalField)).toBe(true)
  await submit.click()
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toHaveText(
    'Assigned 2 selected ships to Return convoy.',
  )
})

test('tools and redesign work independently, including an already open log', async ({
  page,
  extension,
}) => {
  await inventory(page)
  const popup = await extension.open('popup')
  const visuals = popup.getByRole('switch', { name: 'Visual redesign' })
  const tools = popup.getByRole('switch', { name: 'Personal Notes' })
  const logLink = button(page, 'Personal Notes')
  const search = page.getByRole('searchbox', { name: 'Find a ship' })
  await visuals.click()
  await expect(search).toHaveCount(0)
  await expect(logLink).toBeVisible()
  const log = await extension.launchLog(logLink)
  const body = log.getByRole('textbox', { name: 'Note', exact: true })
  await body.fill('Check fuel before departure')
  await button(log, 'Save note').click()
  await expect(log.getByRole('status')).toHaveText('Saved on this device')

  await visuals.click()
  await expect(search).toBeVisible()
  await tools.click()
  await expect(logLink).toHaveCount(0)
  await expect(button(page, 'Open Personal Notes')).toHaveCount(0)
  await expect(search).toBeVisible()
  await expect(log.getByText(/Turn on Meridian and Personal Notes/)).toBeVisible()
  await expect(body).toHaveCount(0)
  await tools.click()
  await expect(body).toHaveValue('Check fuel before departure')
  const reopened = await extension.launchLog(button(popup, 'Open Personal Notes'))
  await expect(reopened.getByRole('textbox', { name: 'Note', exact: true })).toHaveValue(
    'Check fuel before departure',
  )
  expect(popup.isClosed()).toBe(true)
})

test('a damaged table releases enhancements, keeps the form and can recover', async ({ page }) => {
  await inventory(page)
  const field = page.getByRole('textbox', { name: 'Group name' })
  await field.fill('Unsubmitted')
  const status = page.getByRole('columnheader', { name: 'Status' })
  const original = await status.elementHandle()
  await status.evaluate((node) => node.remove())
  await expect(page.locator('meridian-inspector, [data-meridian-ships]')).toHaveCount(0)
  await expect(field).toHaveValue('Unsubmitted')
  await expect(button(page, 'Personal Notes')).toBeVisible()
  await page.locator('thead tr').evaluate((row, cell) => row.append(cell), original)
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(24)
  await expect(field).toHaveValue('Unsubmitted')
})

test('Daywatch persists across new tabs and propagates to native, shadow and editor surfaces', async ({
  page,
  context,
  extension,
}) => {
  await inventory(page)
  const popup = await extension.open('popup')
  await popup.setViewportSize(popupSize)
  const log = await extension.open('log')
  const body = log.getByRole('textbox', { name: 'Note', exact: true })
  await body.fill('An unsaved note in the other tab')
  const selection = select(page, 'Aster Vale')
  await selection.check()
  const nightwatch = popup.getByRole('radio', { name: 'Nightwatch' })
  const daywatch = popup.getByRole('radio', { name: 'Daywatch' })
  await expect(nightwatch).toBeEnabled()
  await expect(nightwatch).toBeChecked()
  await expect(daywatch).not.toBeChecked()
  const background = () =>
    page.locator('html').evaluate((node) => getComputedStyle(node).backgroundColor)
  const foreground = () =>
    button(page, 'Personal Notes').evaluate((node) => getComputedStyle(node).color)
  const night = { background: await background(), foreground: await foreground() }
  await nightwatch.press('ArrowRight')
  await expect(daywatch).toBeChecked()
  const theme = 'data-meridian-theme'
  await expect(popup.locator('html')).toHaveAttribute(theme, 'daywatch')
  await expect(log.locator('html')).toHaveAttribute(theme, 'daywatch')
  await expect(page.locator('html')).toHaveAttribute(theme, 'daywatch')
  await expect(page.locator('meridian-deck')).toHaveAttribute(theme, 'daywatch')
  await expect(page.locator('meridian-inspector')).toHaveAttribute(theme, 'daywatch')
  await expect(daywatch).toBeEnabled()
  await expect(daywatch).toBeFocused()
  await expect.poll(background).not.toBe(night.background)
  await expect.poll(foreground).not.toBe(night.foreground)
  await expect(body).toHaveValue('An unsaved note in the other tab')
  await expect(selection).toBeChecked()
  await capture(popup, 'settings-daywatch')
  await capture(page, 'inventory-daywatch-1366')
  await capture(log, 'log-daywatch-1366')
  await audit(popup, 'button[aria-label="Meridian enabled"]')
  await audit(log, 'textarea')
  await button(page, 'Inspect Aster Vale').press('Enter')
  await expect(page.getByRole('complementary', { name: 'Ship details' })).toBeVisible()
  await capture(page, 'ship-details-daywatch-1366')
  await audit(page, 'meridian-deck', 'meridian-filters', 'meridian-inspector')

  await popup.reload()
  await expect(daywatch).toBeChecked()
  const items = await context.newPage()
  await items.setViewportSize(compact)
  await items.goto('/native-items.html')
  await expect(items.locator('html')).toHaveAttribute(theme, 'daywatch')
  await expect(items.locator('meridian-deck')).toHaveAttribute(theme, 'daywatch')
  await expect(button(items, 'Inspect Northline 4')).toBeVisible()
  await select(items, 'Northline 4').check()
  await capture(items, 'items-daywatch-390')
  await audit(items, 'meridian-deck')

  await daywatch.press('ArrowLeft')
  await expect(nightwatch).toBeChecked()
  await expect(items.locator('meridian-deck')).toHaveAttribute(theme, 'nightwatch')
  await expect(log.locator('html')).toHaveAttribute(theme, 'nightwatch')
  await expect(nightwatch).toBeFocused()
  await expect.poll(background).toBe(night.background)
  await expect.poll(foreground).toBe(night.foreground)
})
