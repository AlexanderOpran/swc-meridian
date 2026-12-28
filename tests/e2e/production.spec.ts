import { expect } from '@playwright/test'
import { button, test } from './fixture'

// Tests the same unpacked build that players get. All requests stay on this computer.
test.use({ productionBuild: true })

test('release ignores the fixture host and keeps settings and the private notes across reloads', async ({
  page,
  extension,
}) => {
  await page.goto('/native-items.html')
  await expect(page.locator('#inventory-form')).toBeVisible()
  const surfaces = page.locator('meridian-deck, meridian-bridge, [data-meridian-ui]')
  await expect(surfaces).toHaveCount(0)

  const popup = await extension.open('popup')
  await expect(popup.getByRole('switch', { name: 'Meridian enabled' })).toBeChecked()
  await expect(popup.getByRole('radio', { name: /Nightwatch/ })).toBeChecked()
  const day = popup.getByRole('radio', { name: /Daywatch/ })
  await day.check()
  await expect(day).toBeEnabled()
  await popup.reload()
  await expect(day).toBeChecked()

  const log = await extension.launchLog(button(popup, 'Open Personal Notes'))
  await button(log, 'New note').press('Enter')
  const field = log.getByRole('textbox', { name: 'Note', exact: true })
  const text = 'Take the auxiliary scanner to the hangar.'
  await field.fill(text)
  await button(log, 'Save note').click()
  await expect(log.getByRole('status')).toHaveText('Saved on this device')
  await log.reload()
  await expect(field).toHaveValue(text)
  await expect(page.getByText(text)).toHaveCount(0)
  await expect(surfaces).toHaveCount(0)
})
