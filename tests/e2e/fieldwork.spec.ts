import { expect, type Locator } from '@playwright/test'
import { audit, button, capture, compact, select, test, tally } from './fixture'

for (const { theme, zoom } of [
  { theme: 'Nightwatch', zoom: false },
  { theme: 'Nightwatch', zoom: true },
  { theme: 'Daywatch', zoom: true },
]) {
  test(`${theme} warning controls stay under a repeated tap at ${zoom ? '200% browser zoom' : 'phone width'}`, async ({
    page,
    extension,
  }) => {
    if (theme === 'Daywatch') {
      await extension.theme(theme, page)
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
    // On a phone the sheet has the paging keys. In a wider window they are in the toolbar.
    const next = button(page, zoom ? 'Next warning' : 'Next item')
    await expect(next).toBeInViewport({ ratio: 1 })
    const target = await next.boundingBox()
    if (!target) throw Error('Expected the paging controls')
    const checkWarning = async (position: number, warning: string) => {
      if (position > 1)
        await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2)
      const steps = zoom ? page.getByRole('group', { name: 'Items with warnings' }) : detail
      await expect(steps.getByText(position + ' of 4')).toBeVisible()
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
    // The two field cases without a warning are listed below it. Each has its own tab stop.
    await detail.getByRole('button', { name: /^Hearthlight/ }).focus()
    await page.keyboard.press('Tab')
    await expect(detail.getByRole('button', { name: /^Field notes/ })).toBeFocused()
    // Back to items is the first tab stop, so one step before it leaves the details.
    await button(page, 'Back to items').press('Shift+Tab')
    await expect(warnings).toBeFocused()
    await expect(detail).toHaveCount(0)
    await expect(select(page, 'Northline 4')).toBeChecked()
    await expect(select(page, 'Deepwell')).toBeChecked()
    await gear.press('Enter')
    // The facts only have a tab stop when they scroll. On a phone they fit, at 200% zoom they don't.
    const facts = detail.getByRole('group', { name: 'Facts' })
    await expect(facts).toHaveCount(zoom ? 1 : 0)
    await expect(detail.getByRole('heading', { name: 'Northline 4' })).toBeInViewport({ ratio: 1 })
    // The places are links, and the largest one is the last tab stop.
    const last = detail.getByRole('link', { name: 'Tarn Reach' })
    await expect(last).toHaveCount(1)
    await last.press('Tab')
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
    await extension.theme('Eclipse', page)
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
    await expect(tally(page, '1 selected')).toBeVisible()
    expect(await position()).toEqual(start)
    await select(page, 'Deepwell').check()
    await expect(button(page, 'Compare 2 items')).toBeVisible()
    expect(await position()).toEqual(start)
    await expect(jump).toBeVisible()
    if (width !== 1166) await expect(jump.getByText('4 locations')).toBeVisible()
  })
}

test('Eclipse differentiates inventory routes, every game menu and one-character gear search', async ({
  page,
  extension,
}) => {
  await extension.theme('Eclipse', page)
  await page.goto('/native-items.html')
  const inventory = button(page, 'Personal inventory')
  const menu = button(page, 'Game menu')
  await inventory.press('ArrowDown')
  const routes = page.getByRole('navigation', { name: 'Game activities' })
  const ships = routes.getByRole('link', { name: 'Ships', exact: true })
  await expect(routes.getByRole('link', { name: 'Items', exact: true })).toBeFocused()
  await expect(routes.getByRole('link')).toHaveCount(11)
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
  // Some places and coordinates contain the digit too. The name with it comes first.
  await expect(results.getByRole('button').first()).toContainText('Northline 4')
  await expect(results.getByRole('button', { name: /Gannet/ })).toHaveCount(0)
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
    // A mark is told apart by its shape and by its color in this theme.
    const marks = (scope: Locator) =>
      scope
        .locator('svg[data-meridian-tone]:not([data-meridian-horizon])')
        .evaluateAll((elements) =>
          elements.map((mark) => {
            const base = mark.querySelector('path')
            return base && [base.getAttribute('d'), getComputedStyle(base).fill].join(' ')
          }),
        )
    // Only the mark beside the name counts, not the picture behind the heading.
    const shelves = [...new Set(await marks(page.locator('h2[data-meridian-bay]')))]
    expect(shelves).toHaveLength(4)
    await button(page, 'Jump to location, 4 locations').click()
    const picker = page.getByRole('dialog', { name: 'Jump to location' })
    await expect(picker).toBeInViewport({ ratio: 1 })
    expect(await marks(picker.getByRole('listitem'))).toEqual(shelves)
    await page.keyboard.press('Escape')
  }
  await checkTheme('Nightwatch')
  await checkTheme('Daywatch')
  await checkTheme('Eclipse')
})

test('a lamp follows the words of the game’s own icon and goes out with them', async ({
  page,
  extension,
}) => {
  const settings = await extension.theme('Eclipse', page)
  await page.goto('/native-items.html')
  const strip = page.locator('.header_alertcontainer')
  const icon = strip.getByRole('img', { name: 'No New Messages', includeHidden: true })
  const original = await icon.elementHandle()
  if (!original) throw new Error('Missing original icon')
  const say = (words: string) =>
    original.evaluate((node, text) => {
      node.setAttribute('alt', text)
      node.setAttribute('title', text)
    }, words)
  const lamp = page
    .getByRole('navigation', { name: 'News and messages' })
    .getByRole('link', { name: /^Messages/ })
  // The bar shows all of it, so the original strip is hidden.
  await expect(strip).toHaveCSS('clip-path', 'inset(50%)')
  await expect(lamp).toHaveAccessibleName('Messages')
  await expect(lamp).toHaveAttribute('title', 'No New Messages')
  await say('2 New Messages')
  await expect(lamp).toHaveAccessibleName('Messages, 2 New Messages')
  await expect(lamp).toContainText('Messages')
  await expect(lamp).toHaveAttribute('data-count', '2')
  await say('No New Messages')
  await expect(lamp).toHaveAccessibleName('Messages')
  await expect(lamp).toHaveText('')
  await settings.getByRole('switch', { name: 'Meridian enabled' }).click()
  await expect(page.locator('meridian-bridge')).toHaveCount(0)
  await expect(strip).toHaveCSS('clip-path', 'none')
  await expect(strip).toBeInViewport()
  expect(await icon.evaluate((node, initial) => node === initial, original)).toBe(true)
})
