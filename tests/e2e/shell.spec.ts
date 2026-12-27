import { expect, type Page } from '@playwright/test'
import { audit, button, capture, test, viewports } from './fixture'

async function openDirectory(page: Page) {
  await button(page, 'Navigate').press('Enter')
  const directory = page.getByRole('navigation', { name: 'Game destinations' })
  const field = directory.getByRole('searchbox', { name: 'Find a destination' })
  await expect(field).toBeFocused()
  return { directory, field }
}

const items = '/native-items.html'

for (const theme of ['Sounding', 'Daywatch']) {
  test(`hovering Ships keeps Items distinct in ${theme}`, async ({ page, extension }) => {
    await page.setViewportSize({ width: 1366, height: 900 })
    if (theme === 'Daywatch') {
      const popup = await extension.open('popup')
      await popup.getByRole('radio', { name: theme }).click()
      await page.bringToFront()
    }
    await page.goto(items)
    await button(page, 'Game menu').press('Enter')
    const rail = page.locator('#inventorypersonal')
    const current = rail.locator('a[data-meridian-current]')
    await expect(current).toHaveText('Items')
    const ships = rail.getByRole('link', { name: 'Ships', exact: true })
    await rail.scrollIntoViewIfNeeded()
    await ships.hover()
    await expect(ships).toHaveCSS('text-decoration-line', 'none')
    await expect(current).toHaveCSS('text-decoration-line', 'underline')
    const states = await rail.evaluate((node) => {
      const row = (label: string) => {
        const el = Array.from(node.querySelectorAll('a[data-meridian-route]'))
          .find((el) => el.textContent?.trim() === label)
          ?.closest('.inventory-item')
        if (!el) throw new Error('Missing fixture category')
        return getComputedStyle(el)
      }
      const selected = row('Items')
      const hovered = row('Ships')
      return {
        separate: hovered.backgroundColor !== selected.backgroundColor,
        divider: hovered.borderTopColor,
        selected: selected.backgroundColor,
      }
    })
    expect(states.separate).toBe(true)
    expect(states.divider).toBe(states.selected)
    await rail.screenshot({
      path: test.info().outputPath('rail-hover-' + theme.toLowerCase() + '.png'),
      animations: 'disabled',
    })
  })
}

for (const viewport of viewports) {
  test(`directory fits and preserves local controls at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(items)
    await page.addStyleTag({
      content: 'meridian-deck, meridian-bridge { font-family: Verdana, Geneva, sans-serif }',
    })
    const inventory = page.getByRole('searchbox', { name: 'Find an item' })
    await inventory.fill('deep')
    const { directory, field } = await openDirectory(page)
    const current = directory.getByRole('link', { name: 'Items', exact: true })
    await expect(current).toHaveAttribute('aria-current', 'page')
    await expect(current).toHaveCSS('font-family', /Meridian Inter/)
    await expect(page.locator('.game-bar')).toHaveCSS('font-family', /Meridian Inter/)
    await expect(page.locator('#inventorypersonal [data-meridian-current]')).toHaveText('Items')
    await expect(directory.getByRole('heading', { name: 'Control', exact: true })).toBeVisible()
    await expect(directory.getByRole('heading', { name: 'Personal inventory' })).toBeVisible()
    await capture(page, 'directory-' + viewport.width)
    if (viewport.width !== 1920) await audit(page, 'meridian-bridge')
    await field.fill('control')
    await expect(directory.getByRole('link')).toHaveCount(3)
    await field.fill('Ships')
    const single = directory.getByRole('link', { name: 'Ships', exact: true })
    await expect(single).toBeVisible()
    expect(await single.evaluate((el) => el.clientWidth)).toBeLessThan(400)
    await field.fill('inventory unknown')
    await expect(directory.getByRole('link')).toHaveCount(0)
    await directory.getByRole('button', { name: 'Clear search' }).click()
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
    await field.fill('material RAW')
    await expect(directory.getByRole('link')).toHaveCount(1)
    await field.press('Enter')
    await expect(directory.getByRole('link', { name: 'Raw Materials' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(page, 'Navigate')).toBeFocused()
    await expect(inventory).toHaveValue('deep')
    await expect(directory).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(items + '$'))
  })
}

test('the active destination follows ordinary links across activity boundaries', async ({
  page,
  extension,
}) => {
  await page.goto(items)
  const { field, directory } = await openDirectory(page)
  const link = directory.getByRole('link', { name: 'Equipment', exact: true })
  await field.fill('position equip')
  await expect(directory.getByRole('link')).toHaveCount(1)
  await field.press('ArrowDown')
  await expect(link).toBeFocused()
  await link.press('Enter')
  const dock = page.locator('.swc-content-rightmenu')
  await expect(dock.locator('.menu [data-meridian-current]')).toHaveText('Equipment')
  await expect(
    page.locator('[data-meridian-items], [data-meridian-item-list], meridian-item-detail'),
  ).toHaveCount(0)
  await expect(button(page, 'Game menu')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#inventorypersonal [data-meridian-current]')).toHaveCount(0)
  await expect(button(page, 'Captain’s Log')).toBeVisible()
  await capture(page, 'equipment-shell')
  const nativeFilter = page.getByRole('searchbox', { name: 'Filter nearby equipment' })
  await nativeFilter.fill('survey')
  await expect(page.getByText('Winter light')).toBeVisible()
  await openDirectory(page)
  await page.keyboard.press('Escape')
  await expect(nativeFilter).toHaveValue('survey')
  await expect(page.locator('.equipment-example [data-meridian-owned]')).toHaveCount(0)
  await extension.zoom200(page)
  await expect(nativeFilter).toHaveValue('survey')
  await audit(page, 'meridian-bridge')
  const quick = page.getByRole('navigation', { name: 'Quick access' })
  await quick.getByRole('link', { name: 'Party' }).press('Enter')
  await expect(quick.getByRole('link', { name: 'Party' })).toHaveAttribute('aria-current', 'page')
  await openDirectory(page)
  await button(page, 'Close').press('Enter')
  await expect(button(page, 'Navigate')).toBeFocused()
  await quick.getByRole('link', { name: 'Items' }).press('Enter')
  await expect(button(page, 'Inspect Northline 4')).toHaveCount(1)
})

test('links disappear on permission, action or identity changes without moving focus', async ({
  page,
}) => {
  await page.goto(items)
  const { field, directory } = await openDirectory(page)
  const source = page.locator('.menu a[href="?view=Equipment"]')
  const link = directory.getByRole('link', { name: 'Equipment' })
  async function checkWithdrawal(attr: string, value: string) {
    await source.evaluate((el, pair) => el.setAttribute(pair[0], pair[1]), [attr, value] as const)
    await expect(link).toHaveCount(0)
    await source.evaluate((el, name) => el.removeAttribute(name), attr)
    await expect(link).toBeVisible()
  }
  await checkWithdrawal('target', '_blank')
  await checkWithdrawal('onclick', 'return false')
  await checkWithdrawal('hidden', '')
  await checkWithdrawal('ping', '/')
  await checkWithdrawal('aria-disabled', 'true')
  await field.fill('Items')
  const icon = page.locator('#inventorypersonal a.itemsIcon')
  await icon.evaluate((el) => el.setAttribute('href', '?entityType=Ships'))
  await expect(directory.getByRole('link')).toHaveCount(0)
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('Items')
  await expect(page.locator('meridian-deck')).toHaveCount(1)
})

test('preserves changing announcements and the original banner through disable', async ({
  page,
  extension,
}) => {
  await page.goto(items)
  const scenery = page.locator('.header_header')
  const hero = await scenery.elementHandle()
  await expect(page.locator('meridian-bridge')).toHaveCount(1)
  await expect(scenery).toBeHidden()
  const field = page.getByRole('searchbox', { name: 'Find an item' })
  await field.fill('Northline')
  await scenery.evaluate((el) => {
    const message = document.createElement('a')
    message.href = '#announcement'
    message.textContent = 'New game notice'
    el.firstElementChild?.append(message)
  })
  const notice = page.getByRole('link', { name: 'New game notice' })
  await expect(notice).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('Northline')
  await notice.evaluate((el) => el.remove())
  await expect(scenery).toBeHidden()
  await scenery.evaluate((el) => el.setAttribute('tabindex', '0'))
  await expect(scenery).toBeVisible()
  await scenery.evaluate((el) => el.removeAttribute('tabindex'))
  await expect(scenery).toBeHidden()
  const popup = await extension.open('popup')
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  await master.click()
  await expect(scenery).toBeVisible()
  expect(await scenery.evaluate((node, source) => node === source, hero)).toBe(true)
  await expect(
    page.locator(
      'meridian-bridge, [data-meridian-route], [data-meridian-insignia], [data-meridian-scenery]',
    ),
  ).toHaveCount(0)
  await master.click()
  await expect(page.locator('meridian-bridge')).toHaveCount(1)
  await expect(scenery).toBeHidden()
})

test('compact keyboard order follows alerts, navigation and inventory actions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(items)
  const bridge = page.locator('meridian-bridge')
  await expect(bridge).toHaveCount(1)
  const last = page.locator('.header_alertcontainer > a').last()
  await last.focus()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Navigate' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Game menu' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Captain’s Log' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: /4 with warnings/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('searchbox', { name: 'Find an item' })).toBeFocused()
})

test('the compass responds immediately, can be interrupted and honors reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(items)
  const compass = page.locator('meridian-bridge .navigate')
  const horizon = page.locator('meridian-bridge .horizon')
  const initial = await compass.boundingBox()
  await compass.press('Enter')
  const search = page.getByRole('searchbox', { name: 'Find a destination' })
  await expect(search).toBeFocused()
  await expect(horizon).toHaveCSS('animation-duration', '0.54s')
  await expect(horizon.locator('.sweep')).toHaveCSS('animation-duration', '0.48s')
  await search.press('Escape')
  await expect(compass).toBeFocused()
  await expect(horizon).toHaveCount(0)
  await compass.press('Enter')
  await search.fill('droids')
  await expect(
    page.getByRole('navigation', { name: 'Game destinations' }).getByRole('link'),
  ).toHaveCount(1)
  await horizon.evaluate(async (element) => {
    await Promise.all(
      element.getAnimations({ subtree: true }).map((animation) => animation.finished),
    )
  })
  await expect(horizon).toHaveCSS('opacity', '0')
  expect(await compass.boundingBox()).toEqual(initial)
  await search.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await compass.press('Enter')
  await expect(search).toBeFocused()
  await expect(horizon).toHaveCSS('animation-name', 'none')
  await expect(horizon.locator('.stars')).toHaveCSS('animation-name', 'none')
  await expect(compass.locator('.facet')).toHaveCSS('transition-duration', '0s')
  await search.press('Tab')
  await expect(button(page, 'Close')).toBeFocused()
})

test('directory and rail share symbols with the original links and respect extra game content', async ({
  page,
}) => {
  await page.goto(items)
  const rail = page.locator('.swc-content-rightmenu')
  const control = rail.locator('.menu a[href="?view=Equipment"]')
  const custom = control.locator('[data-meridian-insignia]')
  await expect(custom).toHaveCount(1)
  await expect(rail.locator('#inventorypersonal [data-meridian-insignia]')).toHaveCount(9)
  const { directory, field } = await openDirectory(page)
  const entry = directory.getByRole('link', { name: 'Equipment', exact: true })
  const silhouette = await entry.locator('svg.station path').first().getAttribute('d')
  expect(await custom.locator('path').first().getAttribute('d')).toBe(silhouette)
  await control.evaluate((el) => el.prepend(document.createElement('span')))
  await expect(custom).toHaveCount(0)
  await expect(control.locator('span')).toHaveCount(1)
  await expect(field).toBeFocused()
  await control.locator('span').evaluate((el) => el.remove())
  await expect(custom).toHaveCount(1)
  await expect(field).toBeFocused()
})
