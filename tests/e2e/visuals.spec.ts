import { expect, type Page } from '@playwright/test'
import { audit, button, capture, compact, select, test, viewports } from './fixture'

async function resetPosition(page: Page) {
  await page.bringToFront()
  await page.mouse.move(0, 0)
  await page.evaluate(async () => {
    await document.fonts.ready
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  })
  await expect(select(page, 'Northline 4')).toBeChecked()
  await expect(select(page, 'Deepwell')).toBeChecked()
}

for (const viewport of viewports) {
  test(`same fictional equipment before and after each watch at ${viewport.width}px`, async ({
    page,
    extension,
  }) => {
    await page.setViewportSize(viewport)
    const popup = await extension.open('popup')
    const master = popup.getByRole('switch', { name: 'Meridian enabled' })
    await master.click()
    await expect(master).not.toBeChecked()
    await page.goto('/native-items.html')
    const deck = page.locator('meridian-deck')
    const detail = page.locator('meridian-item-detail')
    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    await page.locator('img.blockImage').evaluateAll(async (images) => {
      await Promise.all(
        images
          .filter((image) => image instanceof HTMLImageElement)
          .map((image) => {
            // The game loads a picture when it comes near. This page never scrolls that far.
            image.loading = 'eager'
            return image.decode()
          }),
      )
    })
    await resetPosition(page)
    await expect(deck).toHaveCount(0)
    await expect(page.locator('[data-meridian-ui]')).toHaveCount(0)
    await page.screenshot({
      path: test.info().outputPath(`before-${viewport.width}.png`),
      animations: 'disabled',
      caret: 'hide',
    })
    await master.click()
    await expect(button(page, 'Compare 2 items')).toBeVisible()
    await expect(detail).toHaveAttribute('data-meridian-theme', 'nightwatch')
    await resetPosition(page)
    await capture(page, `nightwatch-${viewport.width}`)
    async function captureTheme(name: 'Daywatch' | 'Eclipse') {
      const theme = name.toLowerCase()
      await popup.getByRole('radio', { name, exact: true }).click()
      await expect(deck).toHaveAttribute('data-meridian-theme', theme)
      await expect(detail).toHaveAttribute('data-meridian-theme', theme)
      await resetPosition(page)
      await capture(page, `${theme}-${viewport.width}`)
      if (viewport.width === 1366) {
        await button(page, 'Inspect Deepwell').press('Enter')
        await expect(detail.getByText('Replace filter')).toBeVisible()
        await audit(page, 'meridian-deck', 'meridian-item-detail')
        await capture(page, `${theme}-warning`)
        await button(page, 'Back to items').press('Enter')
      }
      if (viewport.width === compact.width) {
        await button(page, 'Compare 2 items').press('Enter')
        await audit(page, 'meridian-deck')
        await capture(page, `${theme}-compare`)
        await button(page, 'Back to items').press('Enter')
      }
    }
    await captureTheme('Daywatch')
    await captureTheme('Eclipse')
  })
}
