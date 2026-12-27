import { expect, type Locator } from '@playwright/test'
import { audit, button, capture, select, test } from './fixture'

const theme = 'data-meridian-theme'

function accent(surface: Locator) {
  return surface.evaluate((el) => getComputedStyle(el).getPropertyValue('--m-accent').trim())
}

test.describe('Release toolbar', () => {
  test.use({ productionBuild: true })

  test('choosing Eclipse by keyboard persists when the toolbar reopens', async ({ extension }) => {
    const popup = await extension.open('popup')
    await popup.setViewportSize({ width: 360, height: 520 })
    const choices = popup.getByRole('group', { name: 'Theme', exact: true })
    const sounding = choices.getByRole('radio', { name: 'Sounding', exact: true })
    const eclipse = choices.getByRole('radio', { name: 'Eclipse', exact: true })
    await expect(choices.getByRole('radio')).toHaveCount(3)
    await expect(sounding).toBeChecked()
    await expect(choices.getByRole('radio', { name: 'Daywatch', exact: true })).toBeEnabled()
    await expect(eclipse).toHaveAccessibleDescription('Dark with ice violet accents')
    const original = await accent(popup.locator('html'))
    await sounding.press('ArrowLeft')
    await expect(eclipse).toBeChecked()
    await expect(eclipse).toBeFocused()
    await expect(sounding).not.toBeChecked()
    await expect(popup.locator('html')).toHaveAttribute(theme, 'eclipse')
    const violet = await accent(popup.locator('html'))
    expect(violet).not.toBe(original)
    await capture(popup, 'settings-eclipse')
    await audit(popup, 'button[aria-label="Meridian enabled"]')

    await popup.close()
    const reopened = await extension.open('popup')
    await expect(reopened.getByRole('radio', { name: 'Eclipse' })).toBeChecked()
    await expect(reopened.locator('html')).toHaveAttribute(theme, 'eclipse')
    await expect(reopened.locator('html')).toHaveCSS('--m-accent', violet)
  })
})

test('Eclipse returns to the game frame when Meridian is re-enabled', async ({
  page,
  extension,
}) => {
  await page.goto('/native-items.html')
  await expect(button(page, 'Inspect Deepwell')).toBeVisible()
  const check = select(page, 'Northline 4')
  const group = page.getByRole('textbox', { name: 'Group name' })
  await check.check()
  await group.fill('Unsubmitted stores')
  const popup = await extension.open('popup')
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  const eclipse = popup.getByRole('radio', { name: 'Eclipse', exact: true })
  await eclipse.check()
  await expect(popup.locator('html')).toHaveAttribute(theme, 'eclipse')
  const violet = await accent(popup.locator('html'))
  async function checkSurfaces() {
    const surfaces = ['html', 'meridian-bridge', 'meridian-deck', 'meridian-item-detail']
    await Promise.all(
      surfaces.map(async (selector) => {
        await expect(page.locator(selector)).toHaveAttribute(theme, 'eclipse')
        await expect(page.locator(selector)).toHaveCSS('--m-accent', violet)
      }),
    )
    await expect(check).toBeChecked()
    await expect(group).toHaveValue('Unsubmitted stores')
  }
  await checkSurfaces()
  await master.press('Space')
  await expect(eclipse).toBeDisabled()
  await expect(eclipse).toBeChecked()
  await expect(page.locator('[data-meridian-theme]')).toHaveCount(0)
  await expect(group).toHaveValue('Unsubmitted stores')
  await master.press('Space')
  await expect(eclipse).toBeEnabled()
  await checkSurfaces()
  await extension.zoom200(page)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await capture(page, 'eclipse-zoom-200')
  const review = page.getByRole('button', { name: /with warnings/ })
  await review.press('Enter')
  const detail = page.getByRole('dialog', { name: 'Item details' })
  const warning = detail.getByText('Replace filter')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await warning.scrollIntoViewIfNeeded()
  await expect(warning).toBeInViewport({ ratio: 1 })
  await expect(detail.getByRole('heading', { name: 'Deepwell' })).toBeVisible()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await audit(page, 'meridian-bridge', 'meridian-deck', 'meridian-item-detail')
  await capture(page, 'eclipse-warning-zoom-200')
  await page.keyboard.press('Escape')
  await expect(review).toBeFocused()
  await expect(check).toBeChecked()
})
