import { expect } from '@playwright/test'
import { audit, button, capture, compact, select, test } from './fixture'

for (const { theme, zoom } of [
  { theme: 'Sounding', zoom: false },
  { theme: 'Sounding', zoom: true },
  { theme: 'Daywatch', zoom: true },
]) {
  test(`${theme} warning controls stay under a repeated tap at ${zoom ? '200% browser zoom' : 'phone width'}`, async ({
    page,
    extension,
  }) => {
    if (theme === 'Daywatch') {
      const popup = await extension.open('popup')
      await popup.getByRole('radio', { name: theme }).check()
      await page.bringToFront()
    }
    if (!zoom) await page.setViewportSize(compact)
    await page.goto('/native-items.html')
    const gear = button(page, 'Inspect Northline 4')
    await expect(gear).toBeVisible()
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    if (zoom) await extension.zoom200(page)
    const start = await gear.boundingBox()
    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    if (!zoom) {
      await page.evaluate(() => window.scrollTo(0, 0))
      expect(await gear.boundingBox()).toEqual(start)
      const place = button(page, 'Jump to location, 4 locations')
      await expect(place.getByText('4 locations')).toBeVisible()
      expect((await place.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    }
    const warnings = button(page, '4 with warnings')
    await warnings.click()
    const detail = page.getByRole('dialog', { name: 'Item details' })
    const next = button(page, 'Next item')
    await expect(next).toBeInViewport({ ratio: 1 })
    const target = await next.boundingBox()
    if (!target) throw Error('Expected the paging controls')
    const checkWarning = async (position: number, warning: string) => {
      if (position > 1)
        await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2)
      await expect(detail.getByText(position + ' of 4')).toBeVisible()
      await expect(detail.getByText(warning, { exact: true })).toBeInViewport({ ratio: 1 })
      expect(await next.boundingBox()).toEqual(target)
    }
    await checkWarning(1, 'Replace filter')
    await checkWarning(2, 'Low charge')
    await checkWarning(3, 'Low charge')
    await checkWarning(4, 'Seal damaged')
    await expect(next).toBeDisabled()
    if (theme === 'Daywatch') {
      await expect(page.locator('meridian-item-detail')).toHaveAttribute(
        'data-meridian-theme',
        'daywatch',
      )
      await audit(page, 'meridian-bridge', 'meridian-deck', 'meridian-item-detail')
      await capture(page, 'daywatch-zoom-200')
    } else {
      await capture(page, zoom ? 'warnings-zoom-200' : 'warnings-compact')
    }
    await button(page, 'Back to items').press('Shift+Tab')
    await expect(warnings).toBeFocused()
    await expect(detail).toHaveCount(0)
    await expect(select(page, 'Northline 4')).toBeChecked()
    await expect(select(page, 'Deepwell')).toBeChecked()
    await gear.press('Enter')
    await detail.getByRole('button', { name: 'Open Captain’s Log' }).press('Tab')
    await expect(gear).toBeFocused()
    await expect(gear).toBeInViewport()
    await expect(detail).toHaveCount(0)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })
}

for (const width of [845, 1024, 1166, 1366, 1680]) {
  test(`checking gear keeps the next target steady in Eclipse at ${width}px`, async ({
    page,
    extension,
  }) => {
    const settings = await extension.open('popup')
    await settings.getByRole('radio', { name: 'Eclipse' }).check()
    await page.bringToFront()
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/native-items.html')
    const first = select(page, 'Northline 4')
    const jump = button(page, 'Jump to location, 4 locations')
    await expect(jump).toBeVisible()
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    const position = () =>
      first.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return [rect.left + window.scrollX, rect.top + window.scrollY]
      })
    const start = await position()
    await first.check()
    await expect(page.getByText('1 selected here', { exact: true })).toBeVisible()
    expect(await position()).toEqual(start)
    await select(page, 'Deepwell').check()
    await expect(button(page, 'Compare 2 selected here')).toBeVisible()
    expect(await position()).toEqual(start)
    await expect(jump).toBeVisible()
    if (width !== 1166) await expect(jump.getByText('4 locations')).toBeVisible()
  })
}

test('Eclipse differentiates inventory routes, every game menu and one-character gear search', async ({
  page,
  extension,
}) => {
  const settings = await extension.open('popup')
  await settings.getByRole('radio', { name: 'Eclipse' }).check()
  await page.bringToFront()
  await page.goto('/native-items.html')
  const inventory = button(page, 'Personal inventory')
  const menu = button(page, 'Game menu')
  await inventory.press('ArrowDown')
  const routes = page.getByRole('navigation', { name: 'Game activities' })
  const ships = routes.getByRole('link', { name: 'Ships', exact: true })
  await expect(ships).toBeFocused()
  await expect(routes.getByRole('link')).toHaveCount(9)
  await expect(routes.getByRole('link', { name: 'Equipment' })).toHaveCount(0)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await audit(page, 'meridian-bridge', 'meridian-stations')
  await page.keyboard.press('Escape')
  await expect(inventory).toBeFocused()
  await inventory.press('ArrowUp')
  await expect(routes.getByRole('link', { name: 'Raw Materials' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(ships).toBeHidden()
  await expect(button(page, 'Navigate')).toBeFocused()
  await menu.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeFocused()
  await menu.press('Alt+k')
  const query = page.getByRole('searchbox', { name: 'Find a destination or item' })
  await query.fill('4')
  const results = page.getByRole('region', { name: 'Items on this page' })
  await expect(results.getByRole('button')).toHaveCount(2)
  await expect(results.getByRole('button', { name: /Northline 4/ })).toBeVisible()
  await query.press('Escape')
  await expect(menu).toBeFocused()
})

test('the picker carries place marks over from their shelves', async ({ page, extension }) => {
  const settings = await extension.open('popup')
  await page.goto('/native-items.html')
  async function checkTheme(name: string) {
    await settings.getByRole('radio', { name }).check()
    await page.bringToFront()
    await expect(page.locator('meridian-deck')).toHaveAttribute(
      'data-meridian-theme',
      name.toLowerCase(),
    )
    const headings = page.locator('h2[data-meridian-bay]')
    const images = await headings.evaluateAll((elements) =>
      elements.map(
        (el) =>
          el.querySelector('svg[data-meridian-face] path')?.getAttribute('d') ??
          getComputedStyle(el, '::before').backgroundImage,
      ),
    )
    expect(new Set(images).size).toBe(4)
    await button(page, 'Jump to location, 4 locations').click()
    const picker = page.getByRole('dialog', { name: 'Jump to location' })
    await expect(picker).toBeInViewport({ ratio: 1 })
    await expect(picker.locator('.location-emblem')).toHaveCount(4)
    const choices = await picker.locator('.location-emblem').evaluateAll((elements) =>
      elements.map((el) => {
        const background = getComputedStyle(el).backgroundImage
        return background === 'none' ? el.querySelector('path')?.getAttribute('d') : background
      }),
    )
    expect(choices).toEqual(images)
    await page.keyboard.press('Escape')
  }
  await checkTheme('Sounding')
  await checkTheme('Daywatch')
  await checkTheme('Eclipse')
})

test('signal color belongs to the link and yields to original live counts', async ({
  page,
  extension,
}) => {
  const settings = await extension.open('popup')
  await settings.getByRole('radio', { name: 'Eclipse' }).check()
  await page.bringToFront()
  await page.goto('/native-items.html')
  const alerts = page.locator('.header_alertcontainer')
  const message = alerts.getByRole('link', { name: 'Messages' })
  await expect(message).toHaveAttribute('data-meridian-signal', 'messages')
  const colors = await alerts
    .locator('[data-meridian-signal]')
    .evaluateAll((links) => links.map((el) => getComputedStyle(el, '::before').backgroundColor))
  expect(colors).toEqual(['rgb(78, 167, 252)', 'rgb(0, 184, 204)', 'rgb(169, 174, 255)'])
  const original = await message.elementHandle()
  await message.evaluate((el) => {
    const badge = document.createElement('span')
    badge.textContent = ' 2'
    el.append(badge)
  })
  await expect(message).not.toHaveAttribute('data-meridian-signal', 'messages')
  await expect(message).toHaveAccessibleName('Messages 2')
  await message.locator('span').evaluate((node) => node.remove())
  await expect(message).toHaveAttribute('data-meridian-signal', 'messages')
  await settings.getByRole('switch', { name: 'Meridian enabled' }).click()
  await expect(page.locator('meridian-bridge')).toHaveCount(0)
  await expect(alerts.locator('[data-meridian-signal]')).toHaveCount(0)
  expect(await message.evaluate((node, initial) => node === initial, original)).toBe(true)
})
